import { useCallback, useEffect, useRef, useState } from "react";
import { getCareerPlan, type CareerId, type CareerPlan } from "@/data/curriculum";

export const PASSING = 300;
export const MAX_GRADE = 500;
export const MAX_ATTEMPTS = 4;
export const DEFAULT_CUT_MAXIMA: SemesterCourseCutMaxima = { c1: 150, c2: 150, c3: 200 };

export interface SemesterCourseGrades {
  c1?: number;
  c2?: number;
  c3?: number;
}

export interface SemesterCourseCutMaxima {
  c1: number;
  c2: number;
  c3: number;
}

export interface ScheduleSlot {
  day: "Lunes" | "Martes" | "Miércoles" | "Jueves" | "Viernes" | "Sábado";
  startHour: number; // 6 to 21
  endHour: number; // 7 to 22
  room?: string;
}

export interface ProgressData {
  approved: Set<string>;
  enrolled: Set<string>;
  grades: Record<string, number[]>;
  currentSemesterGrades: Record<string, SemesterCourseGrades>;
  currentSemesterCutMaxima: Record<string, SemesterCourseCutMaxima>;
  schedules: Record<string, ScheduleSlot[]>;
}

export interface ProgressExportPayload {
  version: 4;
  careerId: CareerId;
  exportedAt: string;
  approved: string[];
  enrolled: string[];
  grades: Record<string, number[]>;
  currentSemesterGrades?: Record<string, SemesterCourseGrades>;
  currentSemesterCutMaxima?: Record<string, SemesterCourseCutMaxima>;
  schedules?: Record<string, ScheduleSlot[]>;
}

const storageKeys = (prefix: string) => ({
  progress: `${prefix}:avance:v4`,
  progressV3: `${prefix}:avance:v3`,
  progressV2: `${prefix}:avance:v2`,
  progressV1: `${prefix}:avance:v1`,
  approved: `${prefix}:aprobadas:v1`,
  grades: `${prefix}:notas:v2`,
});

const emptyProgress = (): ProgressData => ({
  approved: new Set(),
  enrolled: new Set(),
  grades: {},
  currentSemesterGrades: {},
  currentSemesterCutMaxima: {},
  schedules: {},
});

function parse(raw: string | null): unknown {
  try { return raw === null ? null : JSON.parse(raw); }
  catch { return null; }
}

function validGrade(value: unknown, max = MAX_GRADE): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= max;
}

function validCutMaxima(value: unknown): value is SemesterCourseCutMaxima {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const maxima = value as Partial<SemesterCourseCutMaxima>;
  return (
    typeof maxima.c1 === "number" &&
    typeof maxima.c2 === "number" &&
    typeof maxima.c3 === "number" &&
    Number.isFinite(maxima.c1) &&
    Number.isFinite(maxima.c2) &&
    Number.isFinite(maxima.c3) &&
    maxima.c1 > 0 &&
    maxima.c2 > 0 &&
    maxima.c3 > 0 &&
    Math.abs(maxima.c1 + maxima.c2 + maxima.c3 - MAX_GRADE) < 0.001
  );
}

function normalizeGrades(raw: unknown, plan: CareerPlan, max: number): Record<string, number[]> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw).flatMap(([id, values]) => {
    if (!plan.courseById.has(id) || !Array.isArray(values)) return [];
    const attempts = values.filter((value) => validGrade(value, max)).slice(0, MAX_ATTEMPTS);
    return attempts.length ? [[id, attempts]] : [];
  }));
}

function normalize(
  approved: unknown,
  enrolled: unknown,
  grades: unknown,
  currentSemesterGrades: unknown,
  currentSemesterCutMaxima: unknown,
  schedules: unknown,
  plan: CareerPlan,
  migrateWeightedCuts = false
): ProgressData {
  const approvedSet = new Set(Array.isArray(approved) ? approved.filter((id) => typeof id === "string" && plan.courseById.has(id)) : []);
  const enrolledSet = new Set(
    Array.isArray(enrolled)
      ? enrolled.filter((id) => typeof id === "string" && plan.courseById.has(id) && !approvedSet.has(id))
      : []
  );

  const normalizedCurrentGrades: Record<string, SemesterCourseGrades> = {};
  if (currentSemesterGrades && typeof currentSemesterGrades === "object" && !Array.isArray(currentSemesterGrades)) {
    for (const [id, val] of Object.entries(currentSemesterGrades)) {
      if (plan.courseById.has(id) && val && typeof val === "object") {
        const v = val as SemesterCourseGrades;
        const factors = migrateWeightedCuts ? { c1: 0.3, c2: 0.3, c3: 0.4 } : { c1: 1, c2: 1, c3: 1 };
        normalizedCurrentGrades[id] = {
          c1: validGrade(v.c1) ? v.c1 * factors.c1 : undefined,
          c2: validGrade(v.c2) ? v.c2 * factors.c2 : undefined,
          c3: validGrade(v.c3) ? v.c3 * factors.c3 : undefined,
        };
      }
    }
  }

  const normalizedCutMaxima: Record<string, SemesterCourseCutMaxima> = {};
  if (currentSemesterCutMaxima && typeof currentSemesterCutMaxima === "object" && !Array.isArray(currentSemesterCutMaxima)) {
    for (const [id, value] of Object.entries(currentSemesterCutMaxima)) {
      if (plan.courseById.has(id) && validCutMaxima(value)) {
        normalizedCutMaxima[id] = value;
      }
    }
  }

  const normalizedSchedules: Record<string, ScheduleSlot[]> = {};
  if (schedules && typeof schedules === "object" && !Array.isArray(schedules)) {
    for (const [id, slots] of Object.entries(schedules)) {
      if (plan.courseById.has(id) && Array.isArray(slots)) {
        normalizedSchedules[id] = slots.filter(
          (s) =>
            s &&
            typeof s === "object" &&
            typeof s.day === "string" &&
            typeof s.startHour === "number" &&
            Number.isInteger(s.startHour) &&
            s.startHour >= 6 &&
            s.startHour <= 21 &&
            typeof s.endHour === "number" &&
            Number.isInteger(s.endHour) &&
            s.endHour > s.startHour &&
            s.endHour <= 22
        );
      }
    }
  }

  return {
    approved: approvedSet,
    enrolled: enrolledSet,
    grades: normalizeGrades(grades, plan, MAX_GRADE),
    currentSemesterGrades: normalizedCurrentGrades,
    currentSemesterCutMaxima: normalizedCutMaxima,
    schedules: normalizedSchedules,
  };
}

function readProgress(plan: CareerPlan): ProgressData | null {
  const keys = storageKeys(plan.storagePrefix);
  try {
    const rawV4 = window.localStorage.getItem(keys.progress);
    if (rawV4 !== null) {
      const value = parse(rawV4) as Partial<ProgressData> | null;
      return normalize(
        value?.approved,
        value?.enrolled,
        value?.grades,
        value?.currentSemesterGrades,
        value?.currentSemesterCutMaxima,
        value?.schedules,
        plan
      );
    }

    const rawV3 = window.localStorage.getItem(keys.progressV3);
    if (rawV3 !== null) {
      const value = parse(rawV3) as Partial<ProgressData> | null;
      return normalize(
        value?.approved,
        value?.enrolled,
        value?.grades,
        value?.currentSemesterGrades,
        undefined,
        value?.schedules,
        plan,
        true
      );
    }

    const rawV2 = window.localStorage.getItem(keys.progressV2);
    if (rawV2 !== null) {
      const value = parse(rawV2) as Partial<ProgressData> | null;
      return normalize(value?.approved, value?.enrolled, value?.grades, undefined, undefined, undefined, plan);
    }

    const rawV1 = window.localStorage.getItem(keys.progressV1);
    if (rawV1 !== null) {
      const value = parse(rawV1) as Partial<ProgressData> | null;
      return normalize(value?.approved, undefined, value?.grades, undefined, undefined, undefined, plan);
    }

    return normalize(
      parse(window.localStorage.getItem(keys.approved)),
      undefined,
      parse(window.localStorage.getItem(keys.grades)),
      undefined,
      undefined,
      undefined,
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
    // Cleanup previous versions
    storage.removeItem(keys.progressV3);
    storage.removeItem(keys.progressV2);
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
        enrolled.delete(id);
      }
      return { ...previous, approved, enrolled };
    });
  };

  const toggleEnrolled = (id: string) => {
    if (!plan.courseById.has(id)) return;
    update((previous) => {
      if (previous.approved.has(id)) return previous;
      const enrolled = new Set(previous.enrolled);
      if (enrolled.has(id)) {
        enrolled.delete(id);
      } else {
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

  // Set Partial Cuts / Seguimientos for current semester (c1, c2, c3)
  const setCorteGrade = (id: string, corte: "c1" | "c2" | "c3", grade: number | undefined) => {
    if (!plan.courseById.has(id)) return;
    if (grade !== undefined && !validGrade(grade)) return;
    update((previous) => {
      const maxima = previous.currentSemesterCutMaxima[id] ?? DEFAULT_CUT_MAXIMA;
      if (grade !== undefined && grade > maxima[corte]) return previous;
      const currentSemesterGrades = { ...previous.currentSemesterGrades };
      const current = { ...(currentSemesterGrades[id] ?? {}) };
      if (grade === undefined) {
        delete current[corte];
      } else {
        current[corte] = grade;
      }

      if (Object.keys(current).length === 0) {
        delete currentSemesterGrades[id];
      } else {
        currentSemesterGrades[id] = current;
      }
      return { ...previous, currentSemesterGrades };
    });
  };

  const setCorteMaxima = (id: string, maxima: SemesterCourseCutMaxima) => {
    if (!plan.courseById.has(id) || !validCutMaxima(maxima)) return;
    update((previous) => {
      const grades = previous.currentSemesterGrades[id] ?? {};
      if (
        (grades.c1 !== undefined && grades.c1 > maxima.c1) ||
        (grades.c2 !== undefined && grades.c2 > maxima.c2) ||
        (grades.c3 !== undefined && grades.c3 > maxima.c3)
      ) {
        return previous;
      }
      const currentSemesterCutMaxima = { ...previous.currentSemesterCutMaxima, [id]: maxima };
      return { ...previous, currentSemesterCutMaxima };
    });
  };

  const finishSemester = (): boolean => {
    let finished = false;
    update((previous) => {
      const courseIds = [...previous.enrolled];
      if (courseIds.length === 0) return previous;

      const ready = courseIds.every((id) => {
        const cuts = previous.currentSemesterGrades[id];
        return (
          cuts?.c1 !== undefined &&
          cuts.c2 !== undefined &&
          cuts.c3 !== undefined &&
          (previous.grades[id]?.length ?? 0) < MAX_ATTEMPTS
        );
      });
      if (!ready) return previous;

      const approved = new Set(previous.approved);
      const grades = { ...previous.grades };
      const currentSemesterGrades = { ...previous.currentSemesterGrades };
      const currentSemesterCutMaxima = { ...previous.currentSemesterCutMaxima };
      const schedules = { ...previous.schedules };

      for (const id of courseIds) {
        const cuts = previous.currentSemesterGrades[id]!;
        const finalGrade = cuts.c1! + cuts.c2! + cuts.c3!;
        grades[id] = [...(grades[id] ?? []), finalGrade];
        if (finalGrade >= PASSING) approved.add(id);
        else approved.delete(id);
        delete currentSemesterGrades[id];
        delete currentSemesterCutMaxima[id];
        delete schedules[id];
      }

      finished = true;
      return {
        ...previous,
        approved,
        enrolled: new Set(),
        grades,
        currentSemesterGrades,
        currentSemesterCutMaxima,
        schedules,
      };
    });
    return finished;
  };

  // Schedule slot management
  const setScheduleSlots = (id: string, slots: ScheduleSlot[]) => {
    if (!plan.courseById.has(id)) return;
    update((previous) => {
      const schedules = { ...previous.schedules };
      if (slots.length === 0) {
        delete schedules[id];
      } else {
        schedules[id] = slots;
      }
      return { ...previous, schedules };
    });
  };

  const importData = (imported: {
    approved?: string[];
    enrolled?: string[];
    grades?: Record<string, number[]>;
    currentSemesterGrades?: Record<string, SemesterCourseGrades>;
    currentSemesterCutMaxima?: Record<string, SemesterCourseCutMaxima>;
    schedules?: Record<string, ScheduleSlot[]>;
    version?: number;
  }) => {
    update(() =>
      normalize(
        imported.approved,
        imported.enrolled,
        imported.grades,
        imported.currentSemesterGrades,
        imported.currentSemesterCutMaxima,
        imported.schedules,
        plan,
        imported.version !== undefined && imported.version < 4
      )
    );
  };

  const getExportData = (): ProgressExportPayload => ({
    version: 4,
    careerId,
    exportedAt: new Date().toISOString(),
    approved: [...data.approved],
    enrolled: [...data.enrolled],
    grades: data.grades,
    currentSemesterGrades: data.currentSemesterGrades,
    currentSemesterCutMaxima: data.currentSemesterCutMaxima,
    schedules: data.schedules,
  });

  return {
    ...data,
    saveError,
    toggle,
    toggleEnrolled,
    setMany,
    setAttempt,
    setCorteGrade,
    setCorteMaxima,
    finishSemester,
    setScheduleSlots,
    reset: () => update(emptyProgress),
    importData,
    getExportData,
  };
}
