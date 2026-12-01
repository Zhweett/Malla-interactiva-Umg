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
  version: 5;
  careerId: CareerId;
  exportedAt: string;
  approved: string[];
  enrolled: string[];
  grades: Record<string, number[]>;
  currentSemesterGrades?: Record<string, SemesterCourseGrades>;
  currentSemesterCutMaxima?: Record<string, SemesterCourseCutMaxima>;
  schedules?: Record<string, ScheduleSlot[]>;
}

export interface StorageNotice {
  type: "info" | "success" | "warning";
  message: string;
}

interface SerializedProgress {
  approved: string[];
  enrolled: string[];
  grades: Record<string, number[]>;
  currentSemesterGrades: Record<string, SemesterCourseGrades>;
  currentSemesterCutMaxima: Record<string, SemesterCourseCutMaxima>;
  schedules: Record<string, ScheduleSlot[]>;
}

interface StoredProgressSnapshot {
  version: 5;
  careerId: CareerId;
  updatedAt: string;
  data: SerializedProgress;
}

const storageKeys = (prefix: string) => ({
  progress: `${prefix}:avance:v5`,
  backup: `${prefix}:avance:v5:backup`,
  progressV4: `${prefix}:avance:v4`,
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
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

function serializeProgress(data: ProgressData): SerializedProgress {
  return {
    approved: [...data.approved],
    enrolled: [...data.enrolled],
    grades: data.grades,
    currentSemesterGrades: data.currentSemesterGrades,
    currentSemesterCutMaxima: data.currentSemesterCutMaxima,
    schedules: data.schedules,
  };
}

function decodeSnapshot(raw: string | null, plan: CareerPlan): { data: ProgressData; updatedAt: string } | null {
  const value = parse(raw);
  if (
    !isRecord(value) ||
    value.version !== 5 ||
    value.careerId !== plan.id ||
    typeof value.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(value.updatedAt)) ||
    !isRecord(value.data)
  ) {
    return null;
  }

  return {
    data: normalize(
      value.data.approved,
      value.data.enrolled,
      value.data.grades,
      value.data.currentSemesterGrades,
      value.data.currentSemesterCutMaxima,
      value.data.schedules,
      plan
    ),
    updatedAt: value.updatedAt,
  };
}

interface ProgressLoadResult {
  data: ProgressData;
  updatedAt: string | null;
  hasBackup: boolean;
  needsMigration: boolean;
  saveError: boolean;
  notice: StorageNotice | null;
}

function loadProgress(plan: CareerPlan): ProgressLoadResult {
  const keys = storageKeys(plan.storagePrefix);
  try {
    const storage = window.localStorage;
    const rawCurrent = storage.getItem(keys.progress);
    const backup = decodeSnapshot(storage.getItem(keys.backup), plan);
    if (rawCurrent !== null) {
      const current = decodeSnapshot(rawCurrent, plan);
      if (current) {
        return {
          data: current.data,
          updatedAt: current.updatedAt,
          hasBackup: backup !== null,
          needsMigration: false,
          saveError: false,
          notice: null,
        };
      }
      if (backup) {
        return {
          data: backup.data,
          updatedAt: backup.updatedAt,
          hasBackup: false,
          needsMigration: true,
          saveError: false,
          notice: {
            type: "warning",
            message: "El guardado principal estaba dañado. Recuperamos automáticamente la copia anterior.",
          },
        };
      }
      return {
        data: emptyProgress(),
        updatedAt: null,
        hasBackup: false,
        needsMigration: false,
        saveError: false,
        notice: {
          type: "warning",
          message: "Encontramos datos locales dañados y no había una copia recuperable. Exporta respaldos periódicamente.",
        },
      };
    }

    if (backup) {
      return {
        data: backup.data,
        updatedAt: backup.updatedAt,
        hasBackup: false,
        needsMigration: true,
        saveError: false,
        notice: {
          type: "warning",
          message: "Faltaba el guardado principal. Recuperamos automáticamente la copia anterior.",
        },
      };
    }

    const legacyKeys = [
      keys.progressV4,
      keys.progressV3,
      keys.progressV2,
      keys.progressV1,
      keys.approved,
      keys.grades,
    ];
    const hasLegacyData = legacyKeys.some((key) => storage.getItem(key) !== null);

    const rawV4 = storage.getItem(keys.progressV4);
    if (rawV4 !== null && isRecord(parse(rawV4))) {
      const value = parse(rawV4) as Partial<SerializedProgress>;
      return {
        data: normalize(
        value?.approved,
        value?.enrolled,
        value?.grades,
        value?.currentSemesterGrades,
        value?.currentSemesterCutMaxima,
        value?.schedules,
        plan
        ),
        updatedAt: null,
        hasBackup: false,
        needsMigration: true,
        saveError: false,
        notice: { type: "info", message: "Actualizamos tu avance al nuevo formato local con respaldo automático." },
      };
    }

    const rawV3 = storage.getItem(keys.progressV3);
    if (rawV3 !== null && isRecord(parse(rawV3))) {
      const value = parse(rawV3) as Partial<SerializedProgress>;
      return {
        data: normalize(
        value?.approved,
        value?.enrolled,
        value?.grades,
        value?.currentSemesterGrades,
        undefined,
        value?.schedules,
        plan,
        true
        ),
        updatedAt: null,
        hasBackup: false,
        needsMigration: true,
        saveError: false,
        notice: { type: "info", message: "Migramos tu avance anterior y activamos una copia local de recuperación." },
      };
    }

    const rawV2 = storage.getItem(keys.progressV2);
    if (rawV2 !== null && isRecord(parse(rawV2))) {
      const value = parse(rawV2) as Partial<SerializedProgress>;
      return {
        data: normalize(value.approved, value.enrolled, value.grades, undefined, undefined, undefined, plan),
        updatedAt: null,
        hasBackup: false,
        needsMigration: true,
        saveError: false,
        notice: { type: "info", message: "Migramos tu avance anterior y activamos una copia local de recuperación." },
      };
    }

    const rawV1 = storage.getItem(keys.progressV1);
    if (rawV1 !== null && isRecord(parse(rawV1))) {
      const value = parse(rawV1) as Partial<SerializedProgress>;
      return {
        data: normalize(value.approved, undefined, value.grades, undefined, undefined, undefined, plan),
        updatedAt: null,
        hasBackup: false,
        needsMigration: true,
        saveError: false,
        notice: { type: "info", message: "Migramos tu avance anterior y activamos una copia local de recuperación." },
      };
    }

    const legacyData = normalize(
      parse(storage.getItem(keys.approved)),
      undefined,
      parse(storage.getItem(keys.grades)),
      undefined,
      undefined,
      undefined,
      plan
    );
    return {
      data: legacyData,
      updatedAt: null,
      hasBackup: false,
      needsMigration: hasLegacyData,
      saveError: false,
      notice: hasLegacyData
        ? { type: "info", message: "Migramos tu avance anterior y activamos una copia local de recuperación." }
        : null,
    };
  } catch {
    return {
      data: emptyProgress(),
      updatedAt: null,
      hasBackup: false,
      needsMigration: false,
      saveError: true,
      notice: null,
    };
  }
}

function saveProgress(plan: CareerPlan, data: ProgressData): { ok: boolean; updatedAt: string | null; hasBackup: boolean } {
  const keys = storageKeys(plan.storagePrefix);
  try {
    const storage = window.localStorage;
    const updatedAt = new Date().toISOString();
    const snapshot: StoredProgressSnapshot = {
      version: 5,
      careerId: plan.id,
      updatedAt,
      data: serializeProgress(data),
    };
    const currentRaw = storage.getItem(keys.progress);
    if (currentRaw && decodeSnapshot(currentRaw, plan)) {
      storage.setItem(keys.backup, currentRaw);
    }
    storage.setItem(keys.progress, JSON.stringify(snapshot));
    // Cleanup previous versions
    storage.removeItem(keys.progressV4);
    storage.removeItem(keys.progressV3);
    storage.removeItem(keys.progressV2);
    storage.removeItem(keys.progressV1);
    storage.removeItem(keys.approved);
    storage.removeItem(keys.grades);
    return { ok: true, updatedAt, hasBackup: storage.getItem(keys.backup) !== null };
  } catch {
    return { ok: false, updatedAt: null, hasBackup: false };
  }
}

export function useProgress(careerId: CareerId) {
  const plan = getCareerPlan(careerId);
  const [initial] = useState(() => loadProgress(plan));
  const [data, setData] = useState(initial.data);
  const current = useRef(data);
  const unsaved = useRef(false);
  const [saveError, setSaveError] = useState(initial.saveError);
  const [storageNotice, setStorageNotice] = useState<StorageNotice | null>(initial.notice);
  const [hasBackup, setHasBackup] = useState(initial.hasBackup);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(initial.updatedAt);

  useEffect(() => {
    if (!initial.needsMigration) return;
    const result = saveProgress(plan, initial.data);
    unsaved.current = !result.ok;
    setSaveError(!result.ok);
    if (result.ok) {
      setLastSavedAt(result.updatedAt);
      setHasBackup(result.hasBackup);
    }
  }, [initial, plan]);

  useEffect(() => {
    const keys = Object.values(storageKeys(plan.storagePrefix));
    const sync = (event: StorageEvent) => {
      if (unsaved.current || (event.key !== null && !keys.includes(event.key))) return;
      const loaded = loadProgress(plan);
      current.current = loaded.data;
      setData(loaded.data);
      setSaveError(loaded.saveError);
      setStorageNotice(loaded.notice);
      setHasBackup(loaded.hasBackup);
      setLastSavedAt(loaded.updatedAt);
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [plan]);

  const update = useCallback((change: (previous: ProgressData) => ProgressData) => {
    const previous = unsaved.current ? current.current : loadProgress(plan).data;
    const next = change(previous);
    current.current = next;
    if (next !== previous) {
      const result = saveProgress(plan, next);
      unsaved.current = !result.ok;
      setSaveError(unsaved.current);
      if (result.ok) {
        setLastSavedAt(result.updatedAt);
        setHasBackup(result.hasBackup);
      }
    }
    setData(next);
  }, [plan]);

  const restoreBackup = () => {
    const keys = storageKeys(plan.storagePrefix);
    try {
      const storage = window.localStorage;
      const backupRaw = storage.getItem(keys.backup);
      const backup = decodeSnapshot(backupRaw, plan);
      if (!backupRaw || !backup) return false;
      const currentRaw = storage.getItem(keys.progress);
      storage.setItem(keys.progress, backupRaw);
      if (currentRaw && decodeSnapshot(currentRaw, plan)) storage.setItem(keys.backup, currentRaw);
      else storage.removeItem(keys.backup);
      current.current = backup.data;
      setData(backup.data);
      setLastSavedAt(backup.updatedAt);
      setHasBackup(storage.getItem(keys.backup) !== null);
      setSaveError(false);
      setStorageNotice({ type: "success", message: "Restauramos la copia local anterior de esta carrera." });
      unsaved.current = false;
      return true;
    } catch {
      setSaveError(true);
      return false;
    }
  };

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
    version: 5,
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
    storageNotice,
    dismissStorageNotice: () => setStorageNotice(null),
    hasBackup,
    lastSavedAt,
    restoreBackup,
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
