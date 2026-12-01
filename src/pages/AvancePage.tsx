import { useEffect, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import PlanNotice from "@/components/PlanNotice";
import ProgressReset from "@/components/ProgressReset";
import CourseSearchModal from "@/components/CourseSearchModal";
import ExportImportModal from "@/components/ExportImportModal";
import StorageNotice from "@/components/StorageNotice";
import {
  COURSE_AREAS,
  getCareerPlan,
  INK,
  yearColor,
  type CareerId,
  type CourseArea,
} from "@/data/curriculum";
import { useProgress, PASSING, MAX_GRADE, MAX_ATTEMPTS } from "@/lib/progress";

const GREEN  = "#16a34a";
const RED    = "#c0392b";
const AMBER  = "#d97706";

function Meter({ value, total, color = INK }: { value: number; total: number; color?: string }) {
  const pct = total === 0 ? 0 : Math.round((value / total) * 100);
  return (
    <div className="h-1.5 w-full rounded-full overflow-hidden" style={{ background: "rgba(26,76,94,0.12)" }}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: `linear-gradient(90deg, ${color}, ${color === GREEN ? "#4ade80" : "#0ea5e9"})`, transition: "width 0.25s ease-out" }} />
    </div>
  );
}

function StatTile({ label, value, hint, accent }: { label: string; value: string; hint: string; accent?: string }) {
  return (
    <div className="stat-tile border px-4 py-3 bg-white" style={{ borderColor: "#e5e7eb" }}>
      <div className="text-sm font-semibold" style={{ color: "rgba(26,76,94,0.8)" }}>{label}</div>
      <div className="text-2xl font-bold tabular-nums leading-tight mt-1" style={{ color: accent ?? INK }}>{value}</div>
      <div className="mt-0.5 text-sm text-slate-600">{hint}</div>
    </div>
  );
}

function CheckIcon({ color }: { color: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6.4 L4.6 9 L10 3" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function AttemptInput({
  courseId, courseName, index, value, onSave,
}: {
  courseId: string; courseName: string; index: number; value: number | undefined;
  onSave: (id: string, index: number, nota: number | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(value !== undefined ? String(value) : "");
  const label = `Intento ${index + 1} de ${courseName}`;

  const commit = () => {
    const text = val.trim().replace(",", ".");
    if (text === "") {
      setEditing(false);
      return;
    }
    const grade = Number(text);
    if (Number.isFinite(grade) && grade >= 0 && grade <= MAX_GRADE) onSave(courseId, index, grade);
    setEditing(false);
  };

  const passed = value !== undefined && value >= PASSING;
  const failed = value !== undefined && value < PASSING;

  if (editing) {
    return (
      <input
        type="number" min={0} max={MAX_GRADE} step="any" inputMode="decimal"
        aria-label={label}
        value={val}
        autoFocus
        onChange={(e) => setVal(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); if (e.key === "Escape") setEditing(false); }}
        className="min-h-11 w-24 rounded border px-2 text-center text-base font-bold tabular-nums"
        style={{ borderColor: INK, color: INK }}
      />
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold text-slate-600">Intento {index + 1}</span>
      <button
        type="button"
        aria-label={`${value === undefined ? "Agregar" : "Editar"} nota. ${label}`}
        onClick={(e) => {
          e.stopPropagation();
          setVal(value !== undefined ? String(value) : "");
          setEditing(true);
        }}
        className="min-h-11 rounded border px-3 text-sm font-bold tabular-nums"
        style={{
          borderColor: passed ? GREEN + "80" : failed ? RED + "80" : "#e0e0e0",
          color: passed ? GREEN : failed ? RED : INK,
          background: passed ? "#f0fff4" : failed ? "#fff5f5" : "#f9f9f9",
        }}
      >
        {value !== undefined ? value : "Agregar nota"}
      </button>
      {value !== undefined && (
        <>
          <span className="rounded px-2 py-0.5 text-xs font-bold"
            style={{ background: passed ? "#e6f7ec" : "#fde8e8", color: passed ? GREEN : RED }}>
            {passed ? "Aprobada" : "Reprobada"}
          </span>
          <button
            onClick={(e) => { e.stopPropagation(); onSave(courseId, index, null); }}
            className="min-h-11 rounded px-2 text-sm text-red-800 underline"
            aria-label={`Borrar este intento y los siguientes. ${label}`}
          >Borrar</button>
        </>
      )}
    </div>
  );
}

export default function AvancePage({ careerId }: { careerId: CareerId }) {
  const plan = getCareerPlan(careerId);
  const {
    allCourses,
    courseById,
    creditsMissingFor,
    creditsOf,
    englishIds,
    isCourseUnlocked,
    prereqsOf,
    semesters,
    totalCredits,
  } = plan;

  const {
    approved,
    enrolled,
    grades,
    saveError,
    storageNotice,
    dismissStorageNotice,
    hasBackup,
    lastSavedAt,
    restoreBackup,
    toggle,
    toggleEnrolled,
    setMany,
    setAttempt,
    reset,
    importData,
    getExportData,
  } = useProgress(careerId);

  const [excludedEnglish, setExcludedEnglish] = useState<Set<string>>(() => new Set());
  const [activeAreaFilter, setActiveAreaFilter] = useState<CourseArea | "all">("all");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExportImportOpen, setIsExportImportOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const approvedCredits = creditsOf(approved);
  const enrolledCredits = creditsOf(enrolled);
  const percent = totalCredits ? Math.round((approvedCredits / totalCredits) * 100) : 0;

  const missingPrereqs = (id: string) => prereqsOf(id).filter((p) => !approved.has(p));
  const available = allCourses.filter((c) => !approved.has(c.id) && isCourseUnlocked(c.id, approved));
  const visibleAvailable = available.filter(
    (course) => activeAreaFilter === "all" || course.area === activeAreaFilter,
  );
  const irregular = allCourses.filter((c) => approved.has(c.id) && missingPrereqs(c.id).length > 0);
  const completeSemesters = semesters.filter((s) => s.courses.every((c) => approved.has(c.id)));

  // Promedio ponderado
  const gradedCourses = allCourses.filter((c) => grades[c.id]?.length);
  const gradedForAvg = gradedCourses.filter((c) => !excludedEnglish.has(c.id));
  const { totalGradedCredits, weightedSum } = gradedForAvg.reduce(
    (acc, c) => {
      const attempts = grades[c.id];
      return {
        totalGradedCredits: acc.totalGradedCredits + attempts.length * c.credits,
        weightedSum: acc.weightedSum + attempts.reduce((s, n) => s + n * c.credits, 0),
      };
    },
    { totalGradedCredits: 0, weightedSum: 0 }
  );
  const weightedAvg = totalGradedCredits > 0 ? weightedSum / totalGradedCredits : null;

  const failedCourses = allCourses.filter((c) => {
    const attempts = grades[c.id];
    return attempts?.length && !attempts.some((n) => n >= PASSING);
  });
  const passedGraded = gradedCourses.filter((c) => grades[c.id].some((n) => n >= PASSING));
  const hasData = approved.size > 0 || enrolled.size > 0 || Object.keys(grades).length > 0;

  const handleSelectSearchedCourse = (courseId: string) => {
    const el = document.getElementById(`course-row-${courseId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("ring-2", "ring-[#1a4c5e]");
      setTimeout(() => el.classList.remove("ring-2", "ring-[#1a4c5e]"), 2000);
    }
  };

  return (
    <main className="min-h-dvh bg-[#fafbfc] font-sans">
      <SiteHeader
        careerId={careerId}
        view="avance"
        title={plan.shortName}
        note={`${plan.name} · avance en este navegador`}
        referenceUrl={plan.referenceUrl}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenExportImport={() => setIsExportImportOpen(true)}
      />

      <StorageNotice saveError={saveError} notice={storageNotice} onDismiss={dismissStorageNotice} />

      <div className="mx-auto max-w-6xl px-4 py-4 sm:px-6">
        {/* Single clean bar for area selection + export/import */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-slate-200 pb-3">
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold">Filtrar por área:</span>
            <select
              value={activeAreaFilter}
              onChange={(e) => setActiveAreaFilter(e.target.value as CourseArea | "all")}
              className="app-select rounded-md border border-slate-300 bg-white py-1 pl-2 pr-6 text-xs text-slate-700 outline-none hover:border-slate-400"
            >
              <option value="all">Todas las áreas ({allCourses.length})</option>
              {Object.values(COURSE_AREAS).map((area) => {
                const count = allCourses.filter((c) => c.area === area.id).length;
                return (
                  <option key={area.id} value={area.id}>
                    {area.label} ({count})
                  </option>
                );
              })}
            </select>
          </label>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-500">
              Aprobación: <strong>{PASSING}</strong>/{MAX_GRADE} pts
            </span>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => setIsExportImportOpen(true)}
              className="font-semibold text-[#1a4c5e] underline hover:text-[#143c4a]"
            >
              Exportar / Importar
            </button>
            {hasData && (
              <>
                <span className="text-slate-300">·</span>
                <ProgressReset reset={reset} career={plan.shortName} />
              </>
            )}
          </div>
        </div>

        {/* Progreso principal */}
        <section className="mb-6">
          <div className="flex items-end justify-between gap-4 mb-2 flex-wrap">
            <div>
              <span className="text-5xl font-bold tabular-nums leading-none" style={{ color: INK }}>{percent}</span>
              <span className="text-xl font-bold ml-1" style={{ color: "rgba(26,76,94,0.55)" }}>% del plan</span>
            </div>
            <div className="text-right text-xs text-slate-600 space-y-0.5">
              <div><strong>{approvedCredits}</strong> de {totalCredits} créditos aprobados</div>
              {enrolledCredits > 0 && <div className="text-sky-700 font-semibold">+{enrolledCredits} créditos en curso este semestre</div>}
            </div>
          </div>
          <Meter value={approvedCredits} total={totalCredits} />
        </section>

        {/* Estadísticas */}
        <section className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          <StatTile label="Materias aprobadas" value={`${approved.size}/${allCourses.length}`} hint={`${allCourses.length - approved.size} por cursar`} />
          <StatTile label="Materias en curso" value={`${enrolled.size}`} hint={`${enrolledCredits} créditos inscritos`} accent="#0284c7" />
          <StatTile label="Disponibles ahora" value={`${available.length}`} hint="con prerrequisitos cumplidos" />
          <StatTile label="Semestres completos" value={`${completeSemesters.length}/${semesters.length}`} hint="todas sus materias aprobadas" />
          {gradedCourses.length > 0 && (
            <div className="stat-tile col-span-full border bg-white px-4 py-3 sm:col-span-2" style={{ borderColor: "#e5e7eb" }}>
              <div className="mb-1 text-sm font-semibold" style={{ color: "rgba(26,76,94,0.6)" }}>Promedio ponderado</div>
              <div className="text-2xl font-bold tabular-nums leading-tight" style={{ color: weightedAvg === null ? INK : weightedAvg >= PASSING ? GREEN : RED }}>
                {weightedAvg === null ? "—" : Math.round(weightedAvg)}
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5 mb-2">
                {passedGraded.length} aprobadas · {failedCourses.length} reprobadas
              </div>
              {englishIds.length > 0 && <div className="mb-1 text-sm font-semibold text-slate-700">Incluir inglés en el promedio</div>}
              <div className="flex flex-wrap gap-1">
                {englishIds.map((id) => {
                  const course = courseById.get(id);
                  const included = !excludedEnglish.has(id);
                  const hasGrade = !!grades[id]?.length;
                  return (
                    <button
                      key={id}
                      onClick={() => setExcludedEnglish((prev) => {
                        const next = new Set(prev);
                        if (next.has(id)) next.delete(id); else next.add(id);
                        return next;
                      })}
                      aria-pressed={included}
                      className="min-h-11 rounded border px-2 text-sm font-bold"
                      style={{
                        borderColor: included ? "#4a9ebe" : "#ccc",
                        color: included ? "#4a9ebe" : "#aaa",
                        background: included ? "#f0f9ff" : "#f9f9f9",
                        opacity: hasGrade ? 1 : 0.45,
                      }}
                      title={`${included ? "Excluir" : "Incluir"} ${course?.name ?? id} del promedio`}
                    >
                      {included ? "✓" : "✗"} {course?.name?.replace("General English ", "Eng ") ?? id}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {visibleAvailable.length > 0 && (
          <section className="mb-6 rounded-xl border border-sky-200 bg-sky-50/70 px-4 py-3" aria-labelledby="available-courses-title">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="available-courses-title" className="text-sm font-bold text-sky-900">
                  Materias disponibles para inscribir
                </h2>
                <p className="text-xs text-sky-800/75">
                  Tienen sus prerrequisitos y créditos mínimos cumplidos.
                </p>
              </div>
              <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-sky-800 ring-1 ring-sky-200">
                {visibleAvailable.length}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {visibleAvailable.map((course) => {
                const isEnrolled = enrolled.has(course.id);
                const areaInfo = course.area ? COURSE_AREAS[course.area] : null;
                return (
                  <button
                    key={course.id}
                    type="button"
                    onClick={() => toggleEnrolled(course.id)}
                    aria-pressed={isEnrolled}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-left text-sm font-semibold transition-colors ${
                      isEnrolled
                        ? "border-sky-600 bg-sky-600 text-white"
                        : "border-sky-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50"
                    }`}
                    title={isEnrolled ? "Quitar de las materias en curso" : "Marcar como materia en curso"}
                  >
                    <span>{course.name}</span>
                    <span className={`ml-1 whitespace-nowrap text-xs ${isEnrolled ? "text-sky-100" : "text-slate-500"}`}>
                      ({course.credits} cr.)
                    </span>
                    {areaInfo && (
                      <span
                        className="ml-2 rounded px-1.5 py-0.5 text-[9px] font-bold"
                        style={isEnrolled ? undefined : { background: areaInfo.badgeBg, color: areaInfo.badgeText }}
                      >
                        {isEnrolled ? "En curso" : areaInfo.shortLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Aviso reprobadas */}
        {failedCourses.length > 0 && (
          <section className="border rounded px-4 py-3 mb-6 flex gap-2 items-start" style={{ borderColor: RED, background: "#fff5f5" }}>
            <svg width="14" height="14" viewBox="0 0 14 14" className="mt-0.5 flex-none">
              <path d="M7 1.5 L13 12.5 H1 Z" fill="none" stroke={RED} strokeWidth="1.6"/>
              <path d="M7 5.5 V9" stroke={RED} strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
            <div>
              <div className="mb-1 text-sm font-bold" style={{ color: RED }}>
                Materias reprobadas ({failedCourses.length})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {failedCourses.map((c) => {
                  const attempts = grades[c.id];
                  const last = attempts[attempts.length - 1];
                  return (
                    <span key={c.id} className="rounded px-2 py-0.5 text-sm font-semibold"
                      style={{ background: "#fde8e8", color: RED }}>
                      {c.name} — {last}pts ({attempts.length}/{MAX_ATTEMPTS} intentos)
                    </span>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* Prerrequisitos irregulares */}
        {irregular.length > 0 && (
          <section className="border rounded px-4 py-3 mb-6 flex gap-2 items-start" style={{ borderColor: AMBER, background: "#fffaf0" }}>
            <svg width="14" height="14" viewBox="0 0 14 14" className="mt-0.5 flex-none">
              <path d="M7 1.5 L13 12.5 H1 Z" fill="none" stroke={AMBER} strokeWidth="1.6"/>
              <path d="M7 5.5 V9" stroke={AMBER} strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
            <div>
              <div className="text-sm font-bold" style={{ color: AMBER }}>Prerrequisitos sin aprobar</div>
              <ul className="mt-1 space-y-0.5 text-sm text-slate-700">
                {irregular.map((c) => (
                  <li key={c.id}><span className="font-bold">{c.name}</span>: falta {missingPrereqs(c.id).map((p) => courseById.get(p)?.name ?? p).join(", ")}</li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <div className="mb-4 text-xs text-slate-500">
          Escala de notas: 0 a {MAX_GRADE} pts · Aprobación desde {PASSING} pts.{" "}
          <a href="https://www.unimagdalena.edu.co/Content/Public/Docs/reglamento_estudiantil.pdf" target="_blank" rel="noreferrer" className="font-semibold text-[#1a4c5e] underline">Reglamento estudiantil Unimagdalena</a>
        </div>

        {/* Semestres con notas */}
        <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {semesters.map((sem) => {
            const ids = sem.courses.map((c) => c.id);
            const done = ids.filter((id) => approved.has(id));
            const semCredits = sem.courses.reduce((s, c) => s + c.credits, 0);
            const allDone = done.length === ids.length;

            return (
              <div key={sem.number} className="semester-card border overflow-hidden bg-white" style={{ borderColor: "#e5e7eb" }}>
                <div className="px-3 py-2" style={{ background: yearColor(sem.year) }}>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-lg leading-none tabular-nums" style={{ color: INK }}>{sem.number}</span>
                    <span className="text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "rgba(26,76,94,0.65)" }}>Año {sem.year}</span>
                    {allDone && <CheckIcon color={GREEN} />}
                    <button onClick={() => setMany(ids, !allDone)}
                      className="ml-auto min-h-11 rounded px-2 text-sm font-bold underline"
                      style={{ color: "rgba(26,76,94,0.7)" }}>
                      {allDone ? "Desmarcar todas" : "Marcar todas"}
                    </button>
                  </div>
                  <div className="flex items-center gap-2 mt-1.5">
                    <Meter value={creditsOf(done)} total={semCredits} color={allDone ? GREEN : INK} />
                    <span className="text-[10px] tabular-nums flex-none" style={{ color: "rgba(26,76,94,0.7)" }}>{done.length}/{ids.length}</span>
                  </div>
                </div>

                <ul className="divide-y" style={{ borderColor: "#f0f0f0" }}>
                  {sem.courses.map((course) => {
                    const isDone = approved.has(course.id);
                    const isEnrolled = enrolled.has(course.id);
                    const missing = missingPrereqs(course.id);
                    const creditsNeeded = creditsMissingFor(course.id, approved);
                    const isLocked = !isDone && (missing.length > 0 || creditsNeeded > 0);
                    const attempts = grades[course.id] ?? [];
                    const everPassed = attempts.some((n) => n >= PASSING);
                    const lastFailed = attempts.length > 0 && !everPassed;
                    const canAddAttempt = attempts.length < MAX_ATTEMPTS && (attempts.length === 0 || lastFailed);
                    const visibleSlots = attempts.length + (canAddAttempt ? 1 : 0);

                    const matchesArea = activeAreaFilter === "all" || course.area === activeAreaFilter;
                    const areaInfo = course.area ? COURSE_AREAS[course.area] : null;

                    return (
                      <li
                        key={course.id}
                        id={`course-row-${course.id}`}
                        style={{
                          borderColor: "#f0f0f0",
                          opacity: !matchesArea ? 0.35 : 1,
                          transition: "opacity 0.2s",
                        }}
                      >
                        <div
                          className="w-full px-3 py-2"
                          style={{
                            background: everPassed ? "#f0fff4" : lastFailed ? "#fff5f5" : isEnrolled ? "#f0f9ff" : "#fff",
                            transition: "background 0.15s",
                          }}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-x-2">
                            <button
                              type="button"
                              onClick={() => toggle(course.id)}
                              aria-pressed={isDone}
                              disabled={isLocked}
                              className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded text-left disabled:cursor-not-allowed disabled:opacity-60"
                              title={isLocked ? "Completa primero los requisitos pendientes" : isDone ? "Desmarcar aprobación" : "Marcar como aprobada"}
                            >
                              <span className={`flex size-5 shrink-0 items-center justify-center rounded border ${isDone ? "border-green-800 bg-green-800" : "border-slate-500 bg-white"}`} aria-hidden="true">
                                {isDone && <CheckIcon color="#fff" />}
                              </span>
                              <span className="min-w-0 break-words text-sm leading-snug text-slate-800">
                                {course.name} <span className="whitespace-nowrap font-semibold">({course.credits} cr.)</span>
                              </span>
                            </button>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {/* Toggle enrolled button only when available or already enrolled */}
                              {!isDone && (!isLocked || isEnrolled) && (
                                <button
                                  type="button"
                                  onClick={() => toggleEnrolled(course.id)}
                                  className={`rounded px-2 py-0.5 text-xs font-semibold border transition-colors ${
                                    isEnrolled
                                      ? "bg-sky-600 text-white border-sky-600"
                                      : "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"
                                  }`}
                                  title={isEnrolled ? "Quitar de matriculadas" : "Marcar como cursando este semestre"}
                                >
                                  {isEnrolled ? "En curso" : "+ Cursando"}
                                </button>
                              )}

                              {areaInfo && (
                                <span
                                  className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                                  style={{ background: areaInfo.badgeBg, color: areaInfo.badgeText }}
                                >
                                  {areaInfo.shortLabel}
                                </span>
                              )}

                              {attempts.length > 0 && (
                                <span className="rounded px-2 py-0.5 text-xs font-bold"
                                  style={{ background: everPassed ? "#e6f7ec" : "#fde8e8", color: everPassed ? GREEN : RED }}>
                                  {everPassed ? "Aprobada" : "Reprobada"}
                                </span>
                              )}
                            </div>
                          </div>
                          {isLocked && (
                            <p className="ml-7 text-xs text-slate-600">
                              {missing.length > 0 && `${missing.length} prerrequisito${missing.length === 1 ? "" : "s"} pendiente${missing.length === 1 ? "" : "s"}`}
                              {missing.length > 0 && creditsNeeded > 0 && " · "}
                              {creditsNeeded > 0 && `Faltan ${creditsNeeded} créditos`}
                            </p>
                          )}
                          {/* Filas de intentos */}
                          <details open={attempts.length > 0} className="note-details ml-7 text-sm text-slate-700">
                            <summary className="min-h-11 cursor-pointer rounded py-2 font-semibold text-[#1a4c5e]">Notas</summary>
                            <div className="space-y-1 pb-2">
                              {Array.from({ length: visibleSlots }, (_, i) => (
                                <AttemptInput
                                  key={i}
                                  courseId={course.id}
                                  courseName={course.name}
                                  index={i}
                                  value={attempts[i]}
                                  onSave={setAttempt}
                                />
                              ))}
                              {!everPassed && attempts.length >= MAX_ATTEMPTS && (
                                <span className="text-sm font-semibold" style={{ color: RED }}>
                                  Máximo de intentos alcanzado ({MAX_ATTEMPTS})
                                </span>
                              )}
                            </div>
                          </details>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </section>

      </div>

      <CourseSearchModal
        plan={plan}
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectCourse={handleSelectSearchedCourse}
        approved={approved}
        enrolled={enrolled}
      />

      <ExportImportModal
        plan={plan}
        isOpen={isExportImportOpen}
        onClose={() => setIsExportImportOpen(false)}
        getExportData={getExportData}
        hasBackup={hasBackup}
        lastSavedAt={lastSavedAt}
        onRestoreBackup={restoreBackup}
        onImport={importData}
      />
    </main>
  );
}
