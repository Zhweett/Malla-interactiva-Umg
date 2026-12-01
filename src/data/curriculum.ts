import { ambientalConfig } from "@/data/ambiental";
import { electronicaConfig } from "@/data/electronica";
import { sistemasConfig } from "@/data/sistemas";
import { industrialConfig } from "@/data/industrial";

const careerConfigs = [electronicaConfig, sistemasConfig, industrialConfig, ambientalConfig];
export type CareerId = (typeof careerConfigs)[number]["id"];

export type CourseArea =
  | "ciencias-basicas"
  | "ciencias-ingenieria"
  | "ingenieria-aplicada"
  | "formacion-general"
  | "complementaria-investigacion";

export interface AreaInfo {
  id: CourseArea;
  label: string;
  shortLabel: string;
  badgeBg: string;
  badgeText: string;
  cardBorder: string;
  cardBg: string;
}

export const COURSE_AREAS: Record<CourseArea, AreaInfo> = {
  "ciencias-basicas": {
    id: "ciencias-basicas",
    label: "Ciencias Básicas",
    shortLabel: "Básicas",
    badgeBg: "#e0f2fe",
    badgeText: "#0369a1",
    cardBorder: "#7dd3fc",
    cardBg: "#f0f9ff",
  },
  "ciencias-ingenieria": {
    id: "ciencias-ingenieria",
    label: "Ciencias Básicas de Ingeniería",
    shortLabel: "Básicas Ing.",
    badgeBg: "#fef3c7",
    badgeText: "#b45309",
    cardBorder: "#fcd34d",
    cardBg: "#fffbeb",
  },
  "ingenieria-aplicada": {
    id: "ingenieria-aplicada",
    label: "Ingeniería Aplicada",
    shortLabel: "Aplicada",
    badgeBg: "#f3e8ff",
    badgeText: "#7e22ce",
    cardBorder: "#d8b4fe",
    cardBg: "#faf5ff",
  },
  "formacion-general": {
    id: "formacion-general",
    label: "Formación General e Idiomas",
    shortLabel: "General",
    badgeBg: "#dcfce7",
    badgeText: "#15803d",
    cardBorder: "#86efac",
    cardBg: "#f0fdf4",
  },
  "complementaria-investigacion": {
    id: "complementaria-investigacion",
    label: "Complementaria e Investigación",
    shortLabel: "Investigación",
    badgeBg: "#ffedd5",
    badgeText: "#c2410c",
    cardBorder: "#fdba74",
    cardBg: "#fff7ed",
  },
};

export interface Course {
  id: string;
  name: string;
  credits: number;
  area?: CourseArea;
}

export interface Semester {
  number: number;
  year: number;
  courses: Course[];
}

export interface CareerConfig {
  id: string;
  name: string;
  shortName: string;
  referenceUrl: string;
  description: string;
  storagePrefix: string;
  englishIds: string[];
  semesters: Semester[];
  prerequisites: [string, string][];
  creditLocks: Record<string, number>;
  courseAreas?: Record<string, CourseArea>;
}

export interface CareerPlan extends CareerConfig {
  id: CareerId;
  allCourses: Course[];
  courseById: Map<string, Course>;
  semesterOfCourse: Map<string, number>;
  totalCredits: number;
  prereqsOf: (id: string) => string[];
  unlocksOf: (id: string) => string[];
  creditsOf: (ids: Iterable<string>) => number;
  isCourseUnlocked: (id: string, approvedIds: Set<string>) => boolean;
  creditsMissingFor: (id: string, approvedIds: Set<string>) => number;
  getCourseArea: (id: string) => CourseArea;
}

export const INK = "#164050";

export const yearColor = (year: number) => (year % 2 === 0 ? "#e2f0e2" : "#fce8e2");

/**
 * Infer area if not explicitly declared in course definition.
 */
function inferCourseArea(course: Course, englishIds: string[]): CourseArea {
  if (course.area) return course.area;
  const id = course.id.toLowerCase();
  const name = course.name.toLowerCase();

  if (
    englishIds.includes(course.id) ||
    name.includes("english") ||
    name.includes("lectores") ||
    name.includes("expresión oral") ||
    name.includes("cátedra") ||
    name.includes("catedra") ||
    name.includes("humanística") ||
    name.includes("humanistica") ||
    name.includes("razonamiento")
  ) {
    return "formacion-general";
  }

  if (
    name.includes("cálculo") ||
    name.includes("calculo") ||
    name.includes("álgebra lineal") ||
    name.includes("algebra lineal") ||
    name.includes("física mecánica") ||
    name.includes("fisica mecanica") ||
    name.includes("calor y ondas") ||
    name.includes("ecuaciones diferenciales")
  ) {
    return "ciencias-basicas";
  }

  if (
    name.includes("discretas") ||
    name.includes("probabilidad") ||
    name.includes("estadística") ||
    name.includes("estadistica") ||
    name.includes("especiales") ||
    name.includes("avanzadas") ||
    name.includes("numérico") ||
    name.includes("numerico") ||
    name.includes("operaciones") ||
    name.includes("cuántica") ||
    name.includes("cuantica") ||
    name.includes("sólido") ||
    name.includes("solido") ||
    name.includes("moderna")
  ) {
    return "ciencias-ingenieria";
  }

  if (
    name.includes("investigación") ||
    name.includes("investigacion") ||
    name.includes("deontología") ||
    name.includes("deontologia") ||
    name.includes("ética") ||
    name.includes("etica") ||
    name.includes("gestión de proyectos") ||
    name.includes("gestion de proyectos") ||
    name.includes("ingeniería económica") ||
    name.includes("ingenieria economica") ||
    name.includes("ingeniería de proyectos") ||
    name.includes("ingenieria de proyectos") ||
    name.includes("proyecto culminante") ||
    name.includes("experiencia final") ||
    name.includes("diseño y prototipado") ||
    name.includes("diseno y prototipado") ||
    name.includes("diseño organizacional") ||
    name.includes("legislación") ||
    name.includes("legislacion")
  ) {
    return "complementaria-investigacion";
  }

  return "ingenieria-aplicada";
}

function buildCareerPlan(config: CareerConfig & { id: CareerId }): CareerPlan {
  const allCourses = config.semesters.flatMap((s) => s.courses);
  const courseById = new Map(allCourses.map((c) => [c.id, c]));
  const semesterOfCourse = new Map(
    config.semesters.flatMap((s) => s.courses.map((c) => [c.id, s.number] as const)),
  );
  const totalCredits = allCourses.reduce((sum, c) => sum + c.credits, 0);

  const requires = new Map<string, string[]>();
  const unlocks = new Map<string, string[]>();
  for (const [from, to] of config.prerequisites) {
    requires.set(to, [...(requires.get(to) ?? []), from]);
    unlocks.set(from, [...(unlocks.get(from) ?? []), to]);
  }
  const prereqsOf = (id: string) => requires.get(id) ?? [];
  const unlocksOf = (id: string) => unlocks.get(id) ?? [];

  const creditsOf = (ids: Iterable<string>): number => {
    let sum = 0;
    for (const id of ids) sum += courseById.get(id)?.credits ?? 0;
    return sum;
  };

  const creditsMissingFor = (id: string, approvedIds: Set<string>): number => {
    const minPercent = config.creditLocks[id];
    if (minPercent === undefined) return 0;
    const needed = Math.ceil(minPercent * totalCredits);
    return Math.max(0, needed - creditsOf(approvedIds));
  };

  const isCourseUnlocked = (id: string, approvedIds: Set<string>): boolean =>
    courseById.has(id) && prereqsOf(id).every((prerequisite) => approvedIds.has(prerequisite)) && creditsMissingFor(id, approvedIds) === 0;

  const getCourseArea = (id: string): CourseArea => {
    if (config.courseAreas?.[id]) return config.courseAreas[id];
    const course = courseById.get(id);
    if (!course) return "ingenieria-aplicada";
    return inferCourseArea(course, config.englishIds);
  };

  // Attach area directly to each course instance for fast reference
  allCourses.forEach((c) => {
    if (!c.area) c.area = getCourseArea(c.id);
  });

  return {
    ...config,
    allCourses,
    courseById,
    semesterOfCourse,
    totalCredits,
    prereqsOf,
    unlocksOf,
    creditsOf,
    isCourseUnlocked,
    creditsMissingFor,
    getCourseArea,
  };
}

export const CAREER_LIST = careerConfigs.map(buildCareerPlan);
const careersById = new Map(CAREER_LIST.map((career) => [career.id, career]));
export const DEFAULT_CAREER = careerConfigs[0].id;

export function isCareerId(id: string): id is CareerId {
  return careersById.has(id as CareerId);
}

export function getCareerPlan(careerId: CareerId): CareerPlan {
  return careersById.get(careerId)!;
}
