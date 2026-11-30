import { useCallback, useEffect, useRef, useState } from "react";
import { getCareerPlan, type CareerId, type CareerPlan } from "@/data/curriculum";

export const PASSING = 300;
export const MAX_GRADE = 500;
export const MAX_ATTEMPTS = 4;

export interface ProgressData {
  approved: Set<string>;
  enrolled: Set<string>;
  grades: Record<string, number[]>;
}

export interface ProgressExportPayload {
  version: 2;
  careerId: CareerId;
  exportedAt: string;
  approved: string[];
  enrolled: string[];
  grades: Record<string, number[]>;
}

const storageKeys = (prefix: string) => ({
  progress: `${prefix}:avance:v2`,
  progressV1: `${prefix}:avance:v1`,
  approved: `${prefix}:aprobadas:v1`,
  grades: `${prefix}:notas:v2`,
});

const emptyProgress = (): ProgressData => ({
  approved: new Set(),
  enrolled: new Set(),
  grades: {},
});

function parse(raw: string | null): unknown {
  try { return raw === null ? null : JSON.parse(raw); }
  catch { return null; }
}

function validGrade(value: unknown, max = MAX_GRADE): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
}

function normalizeGrades(raw: unknown, plan: CareerPlan, max: number): Record<string, number[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).flatMap(([id, values]) => {
    if (!plan.courseById.has(id) || !Array.isArray(values)) return [];
    const attempts = values.filter((value) => validGrade(value, max)).slice(0, MAX_ATTEMPTS);
    return attempts.length ? [[id, attempts]] : [];
  }));
}

function normalize(approved: unknown, enrolled: unknown, grades: unknown, plan: CareerPlan): ProgressData {
  const approvedSet = new Set(Array.isArray(approved) ? approved.filter((id) => typeof id === "string" && plan.courseById.has(id)) : []);
  const enrolledSet = new Set(
    Array.isArray(enrolled)
      ? enrolled.filter((id) => typeof id === "string" && plan.courseById.has(id) && !approvedSet.has(id))
      : []
  );

  return {
    approved: approvedSet,
    enrolled: enrolledSet,
    grades: normalizeGrades(grades, plan, MAX_GRADE),
  };
}

function restoreGrades(grades: unknown, legacyGrades: unknown, plan: CareerPlan): Record<string, number[]> {
  const current = normalizeGrades(grades, plan, MAX_GRADE);
  const legacy = normalizeGrades(legacyGrades, plan, MAX_GRADE);
  const ids = new Set([...Object.keys(legacy), ...Object.keys(current)]);
  return Object.fromEntries([...ids].map((id) => [id, [...(legacy[id] ?? []), ...(current[id] ?? [])].slice(0, MAX_ATTEMPTS)]));
}

function readProgress(plan: CareerPlan): ProgressData | null {
  const keys = storageKeys(plan.storagePrefix);
  try {
    const rawV2 = window.localStorage.getItem(keys.progress);
    if (rawV2 !== null) {
      const value = parse(rawV2) as Partial<ProgressData> | null;
      return normalize(value?.approved, value?.enrolled, value?.grades, plan);
    }

    const rawV1 = window.localStorage.getItem(keys.progressV1);
    if (rawV1 !== null) {
      const value = parse(rawV1) as Partial<ProgressData> | null;
      const legacyGrades = (value as (Partial<ProgressData> & { legacyGrades?: unknown }) | null)?.legacyGrades;
      const data = normalize(value?.approved, undefined, value?.grades, plan);
      return { ...data, grades: restoreGrades(value?.grades, legacyGrades, plan) };
    }

    return normalize(
      parse(window.localStorage.getItem(keys.approved)),
      undefined,
      parse(window.localStorage.getItem(keys.grades)),
      plan
    );
  } catch {
    return null;
  }
}

function saveProgress(plan: CareerPlan, data: ProgressData): boolean {
  const keys = storageKeys(plan.storagePrefix);
  try {
    const storage = window.localStorage;
    storage.setItem(
      keys.progress,
      JSON.stringify({
        ...data,
        approved: [...data.approved],
        enrolled: [...data.enrolled],
      })
    );
    // Remove obsolete keys once saved
    storage.removeItem(keys.progressV1);
    storage.removeItem(keys.approved);
    storage.removeItem(keys.grades);
    return true;
  } catch {
    return false;
  }
}

export function useProgress(careerId: CareerId) {
  const plan = getCareerPlan(careerId);
  const [data, setData] = useState(() => readProgress(plan) ?? emptyProgress());
  const current = useRef(data);
  const unsaved = useRef(false);
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    const keys = Object.values(storageKeys(plan.storagePrefix));
    const sync = (event: StorageEvent) => {
      if (unsaved.current || (event.key !== null && !keys.includes(event.key))) return;
      const next = readProgress(plan);
      if (next) {
        current.current = next;
        setData(next);
      }
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [plan]);

  const update = useCallback((change: (previous: ProgressData) => ProgressData) => {
    const previous = unsaved.current ? current.current : readProgress(plan) ?? current.current;
    const next = change(previous);
    current.current = next;
    if (next !== previous) {
      unsaved.current = !saveProgress(plan, next);
      setSaveError(unsaved.current);
    }
    setData(next);
  }, [plan]);

  const toggle = (id: string) => {
    if (!plan.courseById.has(id)) return;
    update((previous) => {
      const approved = new Set(previous.approved);
      const enrolled = new Set(previous.enrolled);

      if (approved.has(id)) {
        approved.delete(id);
      } else {
        if (!plan.isCourseUnlocked(id, approved)) return previous;
        approved.add(id);
        enrolled.delete(id); // If approved, it is no longer pending/enrolled
      }
      return { ...previous, approved, enrolled };
    });
  };

  const toggleEnrolled = (id: string) => {
    if (!plan.courseById.has(id)) return;
    update((previous) => {
      // If already approved, do not mark as enrolled
      if (previous.approved.has(id)) return previous;
      const enrolled = new Set(previous.enrolled);
      if (enrolled.has(id)) {
        enrolled.delete(id);
      } else {
        // Only allow enrolling if all prerequisites and credit locks are satisfied
        if (!plan.isCourseUnlocked(id, previous.approved)) return previous;
        enrolled.add(id);
      }
      return { ...previous, enrolled };
    });
  };

  const setMany = (ids: string[], value: boolean) => {
    update((previous) => {
      const approved = new Set(previous.approved);
      const enrolled = new Set(previous.enrolled);

      for (const id of ids) {
        if (!plan.courseById.has(id)) continue;
        if (!value) {
          approved.delete(id);
        } else if (plan.isCourseUnlocked(id, approved)) {
          approved.add(id);
          enrolled.delete(id);
        }
      }
      return { ...previous, approved, enrolled };
    });
  };

  const setAttempt = (id: string, index: number, grade: number | null) => {
    if (!plan.courseById.has(id) || !Number.isInteger(index) || index < 0 || index >= MAX_ATTEMPTS) return;
    if (grade !== null && !validGrade(grade)) return;
    update((previous) => {
      const attempts = [...(previous.grades[id] ?? [])];
      if (index > attempts.length || (grade === null && index === attempts.length)) return previous;
      const grades = { ...previous.grades };
      const approved = new Set(previous.approved);
      const enrolled = new Set(previous.enrolled);

      if (grade === null) attempts.splice(index);
      else attempts[index] = grade;

      if (attempts.length) grades[id] = attempts;
      else delete grades[id];

      if (attempts.some((value) => value >= PASSING)) {
        approved.add(id);
        enrolled.delete(id);
      } else {
        approved.delete(id);
      }
      return { ...previous, approved, enrolled, grades };
    });
  };

  const importData = (imported: { approved?: string[]; enrolled?: string[]; grades?: Record<string, number[]> }) => {
    update(() => normalize(imported.approved, imported.enrolled, imported.grades, plan));
  };

  const getExportData = (): ProgressExportPayload => ({
    version: 2,
    careerId,
    exportedAt: new Date().toISOString(),
    approved: [...data.approved],
    enrolled: [...data.enrolled],
    grades: data.grades,
  });

  return {
    ...data,
    saveError,
    toggle,
    toggleEnrolled,
    setMany,
    setAttempt,
    reset: () => update(emptyProgress),
    importData,
    getExportData,
  };
}
