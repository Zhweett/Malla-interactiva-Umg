import { useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import PlanNotice from "@/components/PlanNotice";
import CourseSearchModal from "@/components/CourseSearchModal";
import ExportImportModal from "@/components/ExportImportModal";
import ProgressReset from "@/components/ProgressReset";
import {
  COURSE_AREAS,
  getCareerPlan,
  INK,
  type CareerId,
} from "@/data/curriculum";
import {
  useProgress,
  PASSING,
  MAX_GRADE,
  type SemesterCourseGrades,
  type ScheduleSlot,
} from "@/lib/progress";
import { careerRoute, Link } from "@/lib/router";

/* ───────── constants ───────── */
const GREEN = "#1a7a3a";
const RED = "#c0392b";
const AMBER = "#d97706";
const SKY = "#0284c7";
const CREDIT_LIMIT = 19;

const DAYS = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
const HOURS = Array.from({ length: 15 }, (_, i) => i + 7); // 7..21

/* ───────── tiny helpers ───────── */
function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function Pill({ children, color, bg }: { children: React.ReactNode; color: string; bg: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold"
      style={{ color, backgroundColor: bg }}
    >
      {children}
    </span>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 1 — Calculadora de notas por cortes
   ═══════════════════════════════════════════════════════════════ */

function GradeCalcSection({
  plan,
  enrolledIds,
  currentSemesterGrades,
  onSetCorte,
}: {
  plan: ReturnType<typeof getCareerPlan>;
  enrolledIds: Set<string>;
  currentSemesterGrades: Record<string, SemesterCourseGrades>;
  onSetCorte: (id: string, corte: "c1" | "c2" | "c3", value: number | undefined) => void;
}) {
  const courses = [...enrolledIds]
    .map((id) => plan.courseById.get(id)!)
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name));

  if (courses.length === 0) return null;

  return (
    <section aria-label="Calculadora de notas">
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wider" style={{ color: INK }}>
        Notas por cortes
      </h2>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {courses.map((course) => {
          const g = currentSemesterGrades[course.id] ?? {};
          const area = course.area ? COURSE_AREAS[course.area] : null;

          const c1 = g.c1;
          const c2 = g.c2;
          const c3 = g.c3;

          const accumulated =
            (c1 !== undefined ? c1 * 0.3 : 0) +
            (c2 !== undefined ? c2 * 0.3 : 0) +
            (c3 !== undefined ? c3 * 0.4 : 0);

          const filledCortes = [c1, c2, c3].filter((v) => v !== undefined).length;

          // Figure out what is still needed
          let neededMsg = "";
          let neededColor = INK;
          if (filledCortes === 3) {
            if (accumulated >= PASSING) {
              neededMsg = `✓ Aprobada con ${fmt(accumulated)} pts`;
              neededColor = GREEN;
            } else {
              neededMsg = `✗ Reprobada con ${fmt(accumulated)} pts`;
              neededColor = RED;
            }
          } else {
            // Weights of remaining cuts
            const remaining: { corte: string; w: number }[] = [];
            if (c1 === undefined) remaining.push({ corte: "C1", w: 0.3 });
            if (c2 === undefined) remaining.push({ corte: "C2", w: 0.3 });
            if (c3 === undefined) remaining.push({ corte: "C3", w: 0.4 });
            const totalW = remaining.reduce((s, r) => s + r.w, 0);
            const deficit = PASSING - accumulated;

            if (deficit <= 0) {
              neededMsg = `Ya alcanza ${PASSING} pts (${fmt(accumulated)} acum.)`;
              neededColor = GREEN;
            } else {
              const avg = deficit / totalW;
              if (avg > MAX_GRADE) {
                neededMsg = `Imposible aprobar (necesita >${MAX_GRADE} en ${remaining.map((r) => r.corte).join("+")})`;
                neededColor = RED;
              } else {
                neededMsg = `Necesita ~${fmt(avg)} promedio en ${remaining.map((r) => r.corte).join("+")} para aprobar`;
                neededColor = avg > 400 ? AMBER : INK;
              }
            }
          }

          return (
            <div
              key={course.id}
              className="rounded-lg border bg-white p-4"
              style={{ borderColor: area ? area.cardBorder : "#e0e0e0" }}
            >
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3
                    className="truncate text-sm font-bold leading-tight"
                    style={{ color: INK }}
                    title={course.name}
                  >
                    {course.name}
                  </h3>
                  <span className="text-[11px] text-slate-500">{course.credits} cr.</span>
                </div>
                {area && (
                  <Pill color={area.badgeText} bg={area.badgeBg}>
                    {area.shortLabel}
                  </Pill>
                )}
              </div>

              {/* Three cut inputs */}
              <div className="mb-3 grid grid-cols-3 gap-2">
                {(["c1", "c2", "c3"] as const).map((corte, i) => {
                  const labels = ["Seg. 1 (30%)", "Seg. 2 (30%)", "Final (40%)"];
                  const val = g[corte];
                  return (
                    <div key={corte}>
                      <label className="mb-0.5 block text-[10px] font-semibold text-slate-500">
                        {labels[i]}
                      </label>
                      <input
                        type="number"
                        inputMode="decimal"
                        min={0}
                        max={MAX_GRADE}
                        step="any"
                        placeholder="—"
                        value={val !== undefined ? val : ""}
                        onChange={(e) => {
                          const text = e.target.value.trim();
                          if (text === "") {
                            onSetCorte(course.id, corte, undefined);
                          } else {
                            const num = Number(text);
                            if (Number.isFinite(num) && num >= 0 && num <= MAX_GRADE) {
                              onSetCorte(course.id, corte, num);
                            }
                          }
                        }}
                        className="w-full rounded border border-slate-300 px-2 py-1.5 text-center text-sm font-bold tabular-nums outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-200"
                        style={{ color: INK }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* Accumulated bar */}
              <div className="mb-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${Math.min(100, (accumulated / MAX_GRADE) * 100)}%`,
                    background:
                      filledCortes === 3
                        ? accumulated >= PASSING
                          ? GREEN
                          : RED
                        : accumulated >= PASSING
                          ? GREEN
                          : SKY,
                  }}
                />
              </div>

              {/* Result message */}
              <p className="text-xs font-semibold leading-tight" style={{ color: neededColor }}>
                {neededMsg || `Acumulado: ${fmt(accumulated)} pts`}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 2 — Horario semanal
   ═══════════════════════════════════════════════════════════════ */

interface ScheduleModalState {
  courseId: string;
  courseName: string;
  slots: ScheduleSlot[];
}

function ScheduleSection({
  plan,
  enrolledIds,
  schedules,
  onSetSlots,
}: {
  plan: ReturnType<typeof getCareerPlan>;
  enrolledIds: Set<string>;
  schedules: Record<string, ScheduleSlot[]>;
  onSetSlots: (id: string, slots: ScheduleSlot[]) => void;
}) {
  const [editing, setEditing] = useState<ScheduleModalState | null>(null);

  // Build colour map for enrolled courses
  const courseColors = new Map<string, string>();
  const palette = [
    "#0284c7", "#7c3aed", "#db2777", "#059669", "#d97706",
    "#dc2626", "#2563eb", "#7e22ce", "#0d9488", "#ea580c",
  ];
  let ci = 0;
  for (const id of enrolledIds) {
    courseColors.set(id, palette[ci % palette.length]);
    ci++;
  }

  // All scheduled slots
  const allSlots: (ScheduleSlot & { courseId: string; courseName: string; color: string })[] = [];
  for (const id of enrolledIds) {
    const course = plan.courseById.get(id);
    const slots = schedules[id] ?? [];
    for (const slot of slots) {
      allSlots.push({
        ...slot,
        courseId: id,
        courseName: course?.name ?? id,
        color: courseColors.get(id) ?? "#666",
      });
    }
  }

  return (
    <section aria-label="Horario semanal">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: INK }}>
          Horario semanal
        </h2>
      </div>

      {/* Timetable grid */}
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
        <table className="w-full border-collapse text-[11px]" style={{ minWidth: 640 }}>
          <thead>
            <tr className="bg-slate-50">
              <th className="w-14 border-b border-r border-slate-200 px-1 py-2 text-center font-bold text-slate-500">
                Hora
              </th>
              {DAYS.map((day) => (
                <th
                  key={day}
                  className="border-b border-r border-slate-200 px-1 py-2 text-center font-bold last:border-r-0"
                  style={{ color: INK }}
                >
                  {day.slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HOURS.map((hour) => (
              <tr key={hour} className="hover:bg-slate-50/50">
                <td className="border-b border-r border-slate-200 px-1 py-1 text-center font-mono text-[10px] text-slate-400">
                  {hour}:00
                </td>
                {DAYS.map((day) => {
                  const matches = allSlots.filter(
                    (s) => s.day === day && s.startHour <= hour && s.endHour > hour
                  );
                  return (
                    <td
                      key={day}
                      className="relative border-b border-r border-slate-200 p-0 last:border-r-0"
                      style={{ height: 32 }}
                    >
                      {matches.map((m) => (
                        <div
                          key={m.courseId}
                          className="absolute inset-0 flex items-center justify-center px-0.5 text-[9px] font-bold text-white leading-tight"
                          style={{ backgroundColor: m.color + "dd" }}
                          title={`${m.courseName}${m.room ? ` — ${m.room}` : ""} (${m.startHour}:00–${m.endHour}:00)`}
                        >
                          {hour === m.startHour && (
                            <span className="truncate">
                              {m.courseName.length > 12 ? m.courseName.slice(0, 10) + "…" : m.courseName}
                              {m.room ? ` (${m.room})` : ""}
                            </span>
                          )}
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Quick legend + edit buttons per course */}
      <div className="mt-3 flex flex-wrap gap-2">
        {[...enrolledIds].map((id) => {
          const course = plan.courseById.get(id);
          if (!course) return null;
          const color = courseColors.get(id) ?? "#666";
          const slotCount = (schedules[id] ?? []).length;
          return (
            <button
              key={id}
              type="button"
              onClick={() =>
                setEditing({
                  courseId: id,
                  courseName: course.name,
                  slots: schedules[id] ? [...schedules[id]] : [],
                })
              }
              className="inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:bg-slate-50"
              style={{ borderColor: color, color }}
            >
              <span className="size-2.5 rounded-sm" style={{ background: color }} />
              {course.name.length > 20 ? course.name.slice(0, 18) + "…" : course.name}
              <span className="text-slate-400">
                {slotCount > 0 ? `(${slotCount} bloq.)` : "(sin horario)"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Inline schedule editor modal */}
      {editing && (
        <ScheduleEditor
          state={editing}
          onChange={(slots) => setEditing({ ...editing, slots })}
          onSave={() => {
            onSetSlots(editing.courseId, editing.slots);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function ScheduleEditor({
  state,
  onChange,
  onSave,
  onCancel,
}: {
  state: ScheduleModalState;
  onChange: (slots: ScheduleSlot[]) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  const addSlot = () => {
    onChange([...state.slots, { day: "Lunes", startHour: 7, endHour: 8 }]);
  };

  const updateSlot = (i: number, patch: Partial<ScheduleSlot>) => {
    const next = state.slots.map((s, j) => (j === i ? { ...s, ...patch } : s));
    onChange(next);
  };

  const removeSlot = (i: number) => {
    onChange(state.slots.filter((_, j) => j !== i));
  };

  return (
    <div className="mt-3 rounded-lg border border-sky-200 bg-sky-50/60 p-4">
      <h3 className="mb-3 text-sm font-bold" style={{ color: INK }}>
        Horario de <em>{state.courseName}</em>
      </h3>

      <div className="space-y-2">
        {state.slots.map((slot, i) => (
          <div key={i} className="flex flex-wrap items-end gap-2">
            <label className="text-xs">
              <span className="mb-0.5 block font-semibold text-slate-500">Día</span>
              <select
                value={slot.day}
                onChange={(e) => updateSlot(i, { day: e.target.value as ScheduleSlot["day"] })}
                className="app-select rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {DAYS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-0.5 block font-semibold text-slate-500">Inicio</span>
              <select
                value={slot.startHour}
                onChange={(e) => {
                  const sh = Number(e.target.value);
                  updateSlot(i, { startHour: sh, endHour: Math.max(sh + 1, slot.endHour) });
                }}
                className="app-select rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {HOURS.slice(0, -1).map((h) => (
                  <option key={h} value={h}>{h}:00</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-0.5 block font-semibold text-slate-500">Fin</span>
              <select
                value={slot.endHour}
                onChange={(e) => updateSlot(i, { endHour: Number(e.target.value) })}
                className="app-select rounded border border-slate-300 bg-white px-2 py-1.5 text-xs"
              >
                {HOURS.filter((h) => h > slot.startHour).map((h) => (
                  <option key={h} value={h}>{h}:00</option>
                ))}
              </select>
            </label>
            <label className="text-xs">
              <span className="mb-0.5 block font-semibold text-slate-500">Aula/Bloque</span>
              <input
                type="text"
                placeholder="Ej: B3-201"
                value={slot.room ?? ""}
                onChange={(e) => updateSlot(i, { room: e.target.value || undefined })}
                className="w-24 rounded border border-slate-300 px-2 py-1.5 text-xs outline-none focus:border-sky-500"
              />
            </label>
            <button
              type="button"
              onClick={() => removeSlot(i)}
              className="mb-0.5 rounded px-2 py-1.5 text-xs font-bold text-red-600 hover:bg-red-50"
              title="Eliminar bloque"
            >
              ✕
            </button>
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={addSlot}
          className="rounded-md border border-dashed border-sky-400 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
        >
          + Agregar bloque
        </button>
        <div className="flex-1" />
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onSave}
          className="rounded-md bg-sky-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-sky-700"
        >
          Guardar
        </button>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 3 — Carga académica
   ═══════════════════════════════════════════════════════════════ */

function CargaSection({
  enrolledCredits,
  enrolledCount,
}: {
  enrolledCredits: number;
  enrolledCount: number;
}) {
  const over = enrolledCredits > CREDIT_LIMIT;
  return (
    <div
      className="flex items-center gap-4 rounded-lg border px-4 py-3"
      style={{
        borderColor: over ? "#fca5a5" : "#e0e0e0",
        backgroundColor: over ? "#fef2f2" : "#f9fafb",
      }}
    >
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Carga del semestre
        </span>
        <div className="flex items-baseline gap-1.5">
          <span
            className="text-2xl font-bold tabular-nums"
            style={{ color: over ? RED : INK }}
          >
            {enrolledCredits}
          </span>
          <span className="text-sm text-slate-500">/ {CREDIT_LIMIT} cr. máx.</span>
        </div>
      </div>
      <div className="h-8 w-px bg-slate-200" />
      <div>
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Materias
        </span>
        <div className="text-2xl font-bold tabular-nums" style={{ color: INK }}>
          {enrolledCount}
        </div>
      </div>
      {over && (
        <Pill color="#991b1b" bg="#fee2e2">
          ⚠ Excede el límite reglamentario
        </Pill>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════
   SECTION 4 — Materias desbloqueables el próximo semestre
   ═══════════════════════════════════════════════════════════════ */

function UnlockablesSection({
  plan,
  approved,
  enrolledIds,
}: {
  plan: ReturnType<typeof getCareerPlan>;
  approved: Set<string>;
  enrolledIds: Set<string>;
}) {
  // Simulate: if all enrolled are passed
  const hypothetical = new Set([...approved, ...enrolledIds]);

  // Courses that would become available but are NOT already available
  const nextAvailable = plan.allCourses.filter((c) => {
    if (hypothetical.has(c.id)) return false; // already done or in progress
    if (plan.isCourseUnlocked(c.id, approved)) return false; // already available now
    return plan.isCourseUnlocked(c.id, hypothetical);
  });

  if (nextAvailable.length === 0) return null;

  // Group by semester
  const bySem = new Map<number, typeof nextAvailable>();
  for (const c of nextAvailable) {
    const sem = plan.semesterOfCourse.get(c.id) ?? 0;
    if (!bySem.has(sem)) bySem.set(sem, []);
    bySem.get(sem)!.push(c);
  }
  const sortedSems = [...bySem.entries()].sort((a, b) => a[0] - b[0]);

  return (
    <section aria-label="Materias desbloqueables">
      <h2 className="mb-1 text-sm font-bold uppercase tracking-wider" style={{ color: INK }}>
        Se desbloquean al aprobar
      </h2>
      <p className="mb-3 text-xs text-slate-500">
        Materias que estarán disponibles si apruebas todas las que cursas actualmente.
      </p>

      <div className="space-y-3">
        {sortedSems.map(([sem, courses]) => (
          <div key={sem}>
            <h3 className="mb-1.5 text-xs font-bold text-slate-500">
              Semestre {sem}
            </h3>
            <div className="flex flex-wrap gap-2">
              {courses.map((c) => {
                const area = c.area ? COURSE_AREAS[c.area] : null;
                return (
                  <div
                    key={c.id}
                    className="rounded-md border bg-white px-3 py-2 text-xs"
                    style={{ borderColor: area ? area.cardBorder : "#e0e0e0" }}
                  >
                    <span className="font-semibold" style={{ color: INK }}>
                      {c.name}
                    </span>
                    <span className="ml-1.5 text-slate-400">({c.credits} cr.)</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ═══════════════════════════════════════════════════════════════
   MAIN PAGE
   ═══════════════════════════════════════════════════════════════ */

export default function MiSemestrePage({ careerId }: { careerId: CareerId }) {
  const plan = getCareerPlan(careerId);
  const {
    approved,
    enrolled,
    currentSemesterGrades,
    schedules,
    saveError,
    setCorteGrade,
    setScheduleSlots,
    reset,
    getExportData,
    importData,
  } = useProgress(careerId);

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExportImportOpen, setIsExportImportOpen] = useState(false);

  const enrolledCredits = plan.creditsOf(enrolled);

  /* ─── empty state ─── */
  if (enrolled.size === 0) {
    return (
      <main className="flex h-dvh flex-col bg-white font-sans">
        <SiteHeader
          careerId={careerId}
          view="semestre"
          title={plan.shortName}
          note={`${plan.name} · ${plan.semesters.length} semestres`}
          referenceUrl={plan.referenceUrl}
        />
        <PlanNotice plan={plan} saveError={false} />

        <div className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
          <div className="text-5xl">📚</div>
          <h2 className="text-lg font-bold" style={{ color: INK }}>
            No tienes materias en curso
          </h2>
          <p className="max-w-sm text-sm text-slate-600">
            Ve a la <strong>Malla</strong> y marca como "Cursando" las materias que estás viendo
            este semestre para usar la calculadora de notas, el horario y más.
          </p>
          <Link
            to={careerRoute(careerId, "malla")}
            className="inline-flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-bold text-white"
            style={{ background: SKY }}
          >
            Ir a la Malla
          </Link>
        </div>
      </main>
    );
  }

  /* ─── full page ─── */
  return (
    <main className="flex h-dvh flex-col bg-white font-sans">
      <SiteHeader
        careerId={careerId}
        view="semestre"
        title={plan.shortName}
        note={`${plan.name} · ${plan.semesters.length} semestres`}
        referenceUrl={plan.referenceUrl}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenExportImport={() => setIsExportImportOpen(true)}
      />
      <PlanNotice plan={plan} saveError={saveError} />

      {/* Summary bar */}
      <section
        aria-label="Resumen del semestre"
        className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#dce5e9] bg-slate-50 px-4 py-2 sm:px-6"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 min-w-0">
          <span className="text-xs font-semibold text-sky-700">
            {enrolled.size} materia{enrolled.size > 1 ? "s" : ""} en curso
          </span>
          <span className="text-slate-300">·</span>
          <span className="text-xs text-slate-600">
            <strong>{enrolledCredits}</strong>/{CREDIT_LIMIT} créditos
          </span>
          {enrolledCredits > CREDIT_LIMIT && (
            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[11px] font-semibold text-red-800 border border-red-200">
              ⚠ Sobrecarga
            </span>
          )}
          <span className="text-slate-300">·</span>
          <span className="text-xs text-slate-600">
            <strong>{approved.size}</strong> aprobadas
          </span>
        </div>
        <div className="flex items-center gap-2">
          {(approved.size > 0 || enrolled.size > 0) && (
            <ProgressReset reset={reset} career={plan.shortName} />
          )}
        </div>
      </section>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-5xl space-y-8 px-4 py-6 sm:px-6">
          {/* 3. Carga académica */}
          <CargaSection enrolledCredits={enrolledCredits} enrolledCount={enrolled.size} />

          {/* 1. Calculadora de notas */}
          <GradeCalcSection
            plan={plan}
            enrolledIds={enrolled}
            currentSemesterGrades={currentSemesterGrades}
            onSetCorte={setCorteGrade}
          />

          {/* 2. Horario semanal */}
          <ScheduleSection
            plan={plan}
            enrolledIds={enrolled}
            schedules={schedules}
            onSetSlots={setScheduleSlots}
          />

          {/* 4. Materias desbloqueables */}
          <UnlockablesSection plan={plan} approved={approved} enrolledIds={enrolled} />
        </div>
      </div>

      {/* Modals */}
      <CourseSearchModal
        plan={plan}
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectCourse={(id) => {
          setIsSearchOpen(false);
          const el = document.getElementById(`card-${id}`);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
        }}
        approved={approved}
        enrolled={enrolled}
      />
      <ExportImportModal
        plan={plan}
        isOpen={isExportImportOpen}
        onClose={() => setIsExportImportOpen(false)}
        getExportData={getExportData}
        onImport={importData}
      />
    </main>
  );
}
