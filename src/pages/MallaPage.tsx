import { useCallback, useEffect, useRef, useState } from "react";
import SiteHeader from "@/components/SiteHeader";
import PlanNotice from "@/components/PlanNotice";
import ProgressReset from "@/components/ProgressReset";
import CourseSearchModal from "@/components/CourseSearchModal";
import ExportImportModal from "@/components/ExportImportModal";
import {
  COURSE_AREAS,
  getCareerPlan,
  INK,
  yearColor,
  type CareerId,
  type CourseArea,
} from "@/data/curriculum";
import { useProgress } from "@/lib/progress";

const ARROW_COLOR = "#6b1f82";
const ARROW_CROSS_COLOR = "#d97706";
const GREEN = "#1a7a3a";
const CARD_W = 148;
const COL_GAP = 44;
const HOP_R = 5;

interface RawArrow {
  from: string; to: string;
  x1: number; y1: number; midX: number; x2: number; y2: number;
}
interface ProcessedArrow {
  from: string; to: string; path: string;
  hasCrossing: boolean; crossPoints: { x: number; y: number }[];
}

function hCrossesV(hY: number, hXa: number, hXb: number, vX: number, vYa: number, vYb: number, tol = 2): boolean {
  const xMin = Math.min(hXa, hXb), xMax = Math.max(hXa, hXb);
  const yMin = Math.min(vYa, vYb), yMax = Math.max(vYa, vYb);
  return vX > xMin + tol && vX < xMax - tol && hY > yMin + tol && hY < yMax - tol;
}
function hSegsOverlap(y1: number, xa1: number, xb1: number, y2: number, xa2: number, xb2: number, tol = 2): boolean {
  if (Math.abs(y1 - y2) > tol) return false;
  const min1 = Math.min(xa1, xb1), max1 = Math.max(xa1, xb1);
  const min2 = Math.min(xa2, xb2), max2 = Math.max(xa2, xb2);
  return min1 < max2 - tol && min2 < max1 - tol;
}
function vSegsOverlap(x1: number, ya1: number, yb1: number, x2: number, ya2: number, yb2: number, tol = 2): boolean {
  if (Math.abs(x1 - x2) > tol) return false;
  const min1 = Math.min(ya1, yb1), max1 = Math.max(ya1, yb1);
  const min2 = Math.min(ya2, yb2), max2 = Math.max(ya2, yb2);
  return min1 < max2 - tol && min2 < max1 - tol;
}

function buildProcessedArrows(rawArrows: RawArrow[]): ProcessedArrow[] {
  return rawArrows.map((arrow) => {
    const h1Crossings: number[] = [], h2Crossings: number[] = [];
    const crossPoints: { x: number; y: number }[] = [];
    let hasCrossing = false;
    for (const other of rawArrows) {
      if (other.from === arrow.from && other.to === arrow.to) continue;
      const otherVyMin = Math.min(other.y1, other.y2), otherVyMax = Math.max(other.y1, other.y2);
      if (hCrossesV(arrow.y1, arrow.x1, arrow.midX, other.midX, otherVyMin, otherVyMax)) {
        h1Crossings.push(other.midX); crossPoints.push({ x: other.midX, y: arrow.y1 }); hasCrossing = true;
      }
      if (hCrossesV(arrow.y2, arrow.midX, arrow.x2, other.midX, otherVyMin, otherVyMax)) {
        h2Crossings.push(other.midX); crossPoints.push({ x: other.midX, y: arrow.y2 }); hasCrossing = true;
      }
      if (
        hSegsOverlap(arrow.y1, arrow.x1, arrow.midX, other.y1, other.x1, other.midX) ||
        hSegsOverlap(arrow.y1, arrow.x1, arrow.midX, other.y2, other.midX, other.x2) ||
        hSegsOverlap(arrow.y2, arrow.midX, arrow.x2, other.y1, other.x1, other.midX) ||
        hSegsOverlap(arrow.y2, arrow.midX, arrow.x2, other.y2, other.midX, other.x2)
      ) hasCrossing = true;
      if (vSegsOverlap(arrow.midX, arrow.y1, arrow.y2, other.midX, other.y1, other.y2)) hasCrossing = true;
    }
    const sortedH1 = [...new Set(h1Crossings)].sort((a, b) => a - b);
    const sortedH2 = [...new Set(h2Crossings)].sort((a, b) => a - b);
    let path = `M ${arrow.x1} ${arrow.y1}`;
    let curX = arrow.x1;
    for (const hopX of sortedH1) {
      if (hopX - HOP_R > curX) path += ` H ${hopX - HOP_R}`;
      path += ` A ${HOP_R} ${HOP_R} 0 0 0 ${hopX + HOP_R} ${arrow.y1}`; curX = hopX + HOP_R;
    }
    path += ` H ${arrow.midX} V ${arrow.y2}`; curX = arrow.midX;
    for (const hopX of sortedH2) {
      if (hopX - HOP_R > curX) path += ` H ${hopX - HOP_R}`;
      path += ` A ${HOP_R} ${HOP_R} 0 0 0 ${hopX + HOP_R} ${arrow.y2}`; curX = hopX + HOP_R;
    }
    path += ` H ${arrow.x2}`;
    return { from: arrow.from, to: arrow.to, path, hasCrossing, crossPoints };
  });
}

function CheckIcon({ color }: { color: string }) {
  return (
    <svg width="10" height="10" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 6.4 L4.6 9 L10 3" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

function Meter({ value, total, color = INK }: { value: number; total: number; color?: string }) {
  const pct = total === 0 ? 0 : Math.round((value / total) * 100);
  return (
    <div className="h-1 w-full rounded-full overflow-hidden" style={{ background: "rgba(26,76,94,0.12)" }}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color, transition: "width 0.25s ease-out" }} />
    </div>
  );
}

export default function MallaPage({ careerId }: { careerId: CareerId }) {
  const plan = getCareerPlan(careerId);
  const {
    allCourses,
    courseById,
    creditsMissingFor,
    creditsOf,
    isCourseUnlocked,
    prereqsOf,
    prerequisites,
    semesters,
    totalCredits,
    unlocksOf,
  } = plan;

  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [arrows, setArrows] = useState<ProcessedArrow[]>([]);
  const [svgW, setSvgW] = useState(0);
  const [svgH, setSvgH] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const [activeAreaFilter, setActiveAreaFilter] = useState<CourseArea | "all">("all");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isExportImportOpen, setIsExportImportOpen] = useState(false);

  const {
    approved,
    enrolled,
    grades,
    saveError,
    toggle,
    toggleEnrolled,
    setMany,
    reset,
    importData,
    getExportData,
  } = useProgress(careerId);

  // Keyboard shortcut Ctrl+K / Cmd+K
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
  const available = allCourses.filter((c) => !approved.has(c.id) && isCourseUnlocked(c.id, approved));
  const completeSemesters = semesters.filter((s) => s.courses.every((c) => approved.has(c.id)));
  const missingPrereqs = (id: string) => prereqsOf(id).filter((p) => !approved.has(p));
  const irregular = allCourses.filter((c) => approved.has(c.id) && !isCourseUnlocked(c.id, approved));

  const computeArrows = useCallback(() => {
    const container = containerRef.current, content = contentRef.current;
    if (!container || !content || container.clientWidth === 0) return;
    setSvgW(content.offsetWidth);
    setSvgH(content.offsetHeight);
    const contentRect = content.getBoundingClientRect();
    const rawArrows: RawArrow[] = [];
    for (const [from, to] of prerequisites) {
      const fromEl = cardRefs.current[from], toEl = cardRefs.current[to];
      if (!fromEl || !toEl) continue;
      const fRect = fromEl.getBoundingClientRect(), tRect = toEl.getBoundingClientRect();
      const x1 = Math.round(fRect.right - contentRect.left);
      const y1 = Math.round(fRect.top - contentRect.top + fRect.height / 2);
      const x2 = Math.round(tRect.left - contentRect.left);
      const y2 = Math.round(tRect.top - contentRect.top + tRect.height / 2);
      rawArrows.push({ from, to, x1, y1, midX: Math.round((x1 + x2) / 2), x2, y2 });
    }
    setArrows(buildProcessedArrows(rawArrows));
  }, [prerequisites]);

  useEffect(() => {
    computeArrows();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", computeArrows);
      return () => window.removeEventListener("resize", computeArrows);
    }
    const observer = new ResizeObserver(computeArrows);
    if (containerRef.current) observer.observe(containerRef.current);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [computeArrows]);

  useEffect(() => { computeArrows(); }, [approved, computeArrows]);

  const highlighted = hovered
    ? new Set([hovered, ...prereqsOf(hovered), ...unlocksOf(hovered)])
    : null;

  const scrollToCourse = (courseId: string) => {
    setHovered(courseId);
    const el = cardRefs.current[courseId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
      el.focus();
    }
  };

  const yearGroups = Array.from(new Set(semesters.map((semester) => semester.year))).map((year) => ({
    year,
    semesters: semesters.filter((s) => s.year === year),
  }));

  return (
    <main className="flex h-dvh flex-col bg-white font-sans">
      <SiteHeader
        careerId={careerId}
        view="malla"
        title="Plan de estudios"
        note={`${plan.name} · ${semesters.length} semestres`}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenExportImport={() => setIsExportImportOpen(true)}
      />

      <PlanNotice plan={plan} saveError={saveError} />

      {/* Area filters bar */}
      <section aria-label="Filtro por área de formación" className="border-b border-slate-200 bg-white px-4 py-2 sm:px-6">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs no-scrollbar">
          <span className="shrink-0 text-slate-500 font-semibold mr-1">Áreas:</span>
          <button
            type="button"
            onClick={() => setActiveAreaFilter("all")}
            className={`shrink-0 rounded-full px-2.5 py-1 font-semibold transition-colors ${
              activeAreaFilter === "all"
                ? "bg-slate-800 text-white"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Todas ({allCourses.length})
          </button>
          {Object.values(COURSE_AREAS).map((area) => {
            const count = allCourses.filter((c) => c.area === area.id).length;
            const active = activeAreaFilter === area.id;
            return (
              <button
                key={area.id}
                type="button"
                onClick={() => setActiveAreaFilter(active ? "all" : area.id)}
                className="shrink-0 rounded-full px-2.5 py-1 font-semibold transition-colors border"
                style={{
                  background: active ? area.badgeText : area.badgeBg,
                  color: active ? "#fff" : area.badgeText,
                  borderColor: area.cardBorder,
                }}
              >
                {area.label} ({count})
              </button>
            );
          })}
        </div>
      </section>

      {/* Progress summary bar */}
      <section aria-label="Resumen del avance" className="flex flex-wrap items-center gap-x-6 gap-y-3 border-b border-[#dce5e9] bg-slate-50 px-4 py-2.5 sm:px-6">
        <div className="flex w-full items-center gap-3 sm:w-auto sm:min-w-44">
          <span className="text-2xl font-bold tabular-nums leading-none text-[#1a4c5e]">{percent}%</span>
          <div className="flex-1">
            <div className="mb-1 text-xs text-slate-600">{approvedCredits} / {totalCredits} créditos aprobados</div>
            <Meter value={approvedCredits} total={totalCredits} color={GREEN} />
          </div>
        </div>

        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
          <li><strong>{approved.size}/{allCourses.length}</strong> aprobadas</li>
          <li><strong>{enrolled.size}</strong> en curso ({enrolledCredits} cr.)</li>
          <li><strong>{available.length}</strong> disponibles</li>
          <li><strong>{completeSemesters.length}/{semesters.length}</strong> semestres completos</li>
        </ul>

        {irregular.length > 0 && (
          <p className="rounded bg-amber-50 px-2 py-0.5 text-xs text-amber-900 font-semibold border border-amber-200">
            {irregular.length} con requisitos pendientes
          </p>
        )}

        <div className="flex items-center gap-2 sm:ml-auto">
          <button
            type="button"
            onClick={() => setIsExportImportOpen(true)}
            className="text-xs font-semibold text-[#1a4c5e] underline hover:text-[#143c4a]"
          >
            Exportar / Importar
          </button>
          {(approved.size > 0 || enrolled.size > 0 || Object.keys(grades).length > 0) && (
            <>
              <span className="text-slate-300">·</span>
              <ProgressReset reset={reset} career={plan.shortName} />
            </>
          )}
        </div>
      </section>

      <div
        ref={containerRef}
        className="relative min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain"
        aria-label="Diagrama interactivo del plan de estudios"
      >
        <div ref={contentRef} className="relative inline-block min-w-full align-top">
          <svg aria-hidden="true" className="pointer-events-none absolute inset-0" width={svgW} height={svgH} style={{ overflow: "visible", zIndex: 0 }}>
            <defs>
              {[
                { id: "ah-normal", color: ARROW_COLOR },
                { id: "ah-cross", color: ARROW_CROSS_COLOR },
                { id: "ah-dim", color: "rgba(0,0,0,0.1)" },
                { id: "ah-prereq", color: "#c0392b" },
                { id: "ah-unlock", color: GREEN },
              ].map(({ id, color }) => (
                <marker key={id} id={id} markerWidth="9" markerHeight="9" refX="9" refY="4.5" orient="auto" markerUnits="userSpaceOnUse">
                  <polygon points="0 0, 9 4.5, 0 9" fill={color} />
                </marker>
              ))}
            </defs>
            {arrows.map(({ from, to, path, hasCrossing, crossPoints }) => {
              const isPrereq = hovered === to && highlighted?.has(from);
              const isUnlock = hovered === from && highlighted?.has(to);
              const isDim = highlighted && !isPrereq && !isUnlock;
              let stroke = hasCrossing ? ARROW_CROSS_COLOR : ARROW_COLOR;
              let opacity = hasCrossing ? 0.55 : 0.3;
              let sw = 2;
              let marker = hasCrossing ? "url(#ah-cross)" : "url(#ah-normal)";
              if (isDim) { stroke = "rgba(0,0,0,0.15)"; opacity = 0.08; sw = 1.5; marker = "url(#ah-dim)"; }
              else if (isPrereq) { stroke = "#c0392b"; opacity = 0.9; sw = 2.5; marker = "url(#ah-prereq)"; }
              else if (isUnlock) { stroke = GREEN; opacity = 0.9; sw = 2.5; marker = "url(#ah-unlock)"; }
              else if (highlighted) { opacity = 0.08; }
              return (
                <g key={`${careerId}-${from}-${to}`} style={{ transition: "opacity 0.15s" }} opacity={opacity}>
                  <path d={path} fill="none" stroke={stroke} strokeWidth={sw} markerEnd={marker} />
                  {!isDim && crossPoints.map((pt, i) => (
                    <circle key={i} cx={pt.x} cy={pt.y} r={HOP_R} fill="none" stroke={stroke} strokeWidth={1} />
                  ))}
                </g>
              );
            })}
          </svg>

          {/* Year header */}
          <div className="flex sticky top-0 z-20">
            {yearGroups.map(({ year, semesters: ySems }, index) => (
              <div key={year} className="flex-none flex items-center justify-center"
                style={{
                  width: ySems.length * CARD_W + (ySems.length - 1) * COL_GAP + (index < yearGroups.length - 1 ? COL_GAP : 0),
                  background: INK, padding: "8px 0",
                  borderRight: index < yearGroups.length - 1 ? "2px solid rgba(255,255,255,0.15)" : "none",
                }}>
                <span className="text-white font-bold text-sm tracking-wide">Año {year}</span>
              </div>
            ))}
          </div>

          {/* Semester numbers + "Todo" buttons */}
          <div className="flex sticky top-[33px] z-20">
            {semesters.map((sem, si) => {
              const ids = sem.courses.map((c) => c.id);
              const allDone = ids.every((id) => approved.has(id));
              return (
                <div key={sem.number} className="flex-none flex items-center justify-between px-2"
                  style={{ width: CARD_W + (si < semesters.length - 1 ? COL_GAP : 0), background: yearColor(sem.year) }}>
                  <div className="text-center py-1">
                    <span className="font-bold text-lg" style={{ color: "#1a4c5e" }}>{sem.number}</span>
                  </div>
                  <button
                    onClick={() => setMany(ids, !allDone)}
                    className="min-h-11 rounded px-2 text-[10px] font-bold uppercase tracking-wide lg:min-h-0 lg:px-1.5 lg:py-0.5 lg:text-[9px]"
                    style={{ color: allDone ? GREEN : "rgba(26,76,94,0.55)", background: allDone ? "#e6f7ec" : "transparent", border: `1px solid ${allDone ? GREEN + "50" : "transparent"}` }}
                    title={allDone ? "Desmarcar semestre" : "Marcar semestre completo"}
                  >
                    {allDone ? "✓ Listo" : "Todo"}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Cards */}
          <div className="flex relative" style={{ paddingBottom: 32 }}>
            {semesters.map((sem, si) => (
              <div key={sem.number} className="flex-none flex flex-col"
                style={{ width: CARD_W, marginRight: si < semesters.length - 1 ? COL_GAP : 0, background: yearColor(sem.year), paddingTop: 16, paddingBottom: 16 }}>
                <div className="flex flex-col gap-3 items-center">
                  {sem.courses.map((course) => {
                    const isHov = hovered === course.id;
                    const isPrereq = hovered !== null && hovered !== course.id && prereqsOf(hovered).includes(course.id);
                    const isUnlock = hovered !== null && hovered !== course.id && unlocksOf(hovered).includes(course.id);
                    const isActive = highlighted?.has(course.id) ?? false;
                    const isDim = highlighted && !isActive;

                    const isDone = approved.has(course.id);
                    const isEnrolled = enrolled.has(course.id);
                    const missing = missingPrereqs(course.id);
                    const creditsNeeded = creditsMissingFor(course.id, approved);
                    const isLocked = !isDone && (missing.length > 0 || creditsNeeded > 0);
                    const isAvailable = !isDone && !isLocked;

                    const matchesArea = activeAreaFilter === "all" || course.area === activeAreaFilter;
                    const areaInfo = course.area ? COURSE_AREAS[course.area] : null;

                    let borderColor = areaInfo ? areaInfo.cardBorder : "#ccc";
                    let bg = areaInfo ? areaInfo.cardBg : "#fff";
                    let shadow = "none";

                    if (isDone) { borderColor = GREEN; bg = "#f0fff4"; }
                    else if (isEnrolled) { borderColor = "#0284c7"; bg = "#f0f9ff"; shadow = "0 0 0 1px #0284c7"; }
                    else if (isAvailable) { borderColor = "#4a9ebe"; }

                    if (isHov) { borderColor = ARROW_COLOR; bg = "#f3e8ff"; shadow = `0 0 0 2px ${ARROW_COLOR}40`; }
                    else if (isPrereq) { borderColor = "#c0392b"; bg = "#fff5f5"; shadow = "0 0 0 1.5px #c0392b50"; }
                    else if (isUnlock) { borderColor = GREEN; bg = "#f0fff4"; shadow = `0 0 0 1.5px ${GREEN}50`; }

                    const lockReasons = [
                      missing.length > 0 ? `Requiere: ${missing.map((p) => courseById.get(p)?.name ?? p).join(", ")}` : null,
                      creditsNeeded > 0 ? `Faltan ${creditsNeeded} créditos aprobados` : null,
                    ].filter(Boolean).join(" · ");

                    return (
                      <div
                        key={course.id}
                        className="relative"
                        style={{
                          opacity: !matchesArea ? 0.2 : 1,
                          transition: "opacity 0.2s",
                        }}
                      >
                        <button
                          type="button"
                          aria-pressed={isDone}
                          aria-label={`${course.name}, ${course.credits} créditos${isLocked ? `. ${lockReasons}` : ""}`}
                          ref={(el) => { cardRefs.current[course.id] = el; }}
                          onMouseEnter={() => setHovered(course.id)}
                          onMouseLeave={() => setHovered(null)}
                          onFocus={() => setHovered(course.id)}
                          onBlur={() => setHovered(null)}
                          aria-disabled={isLocked}
                          onClick={() => { if (!isLocked) toggle(course.id); }}
                          className={`min-h-11 select-none text-center ${isLocked ? "cursor-not-allowed" : "cursor-pointer"}`}
                          title={isLocked ? lockReasons : isDone ? "Clic: desmarcar aprobación" : "Clic: marcar aprobada"}
                          style={{
                            width: CARD_W - 8,
                            background: bg,
                            border: `1.5px solid ${borderColor}`,
                            borderRadius: 6,
                            padding: "7px 10px 7px",
                            filter: isDim ? "grayscale(60%) opacity(0.3)" : isLocked && !highlighted ? "opacity(0.65)" : "none",
                            boxShadow: shadow,
                            transition: "all 0.15s",
                            position: "relative",
                            zIndex: 1,
                          }}
                        >
                          {isDone && (
                            <span className="absolute top-1 right-1.5 flex items-center justify-center rounded-sm"
                              style={{ width: 13, height: 13, background: GREEN }}>
                              <CheckIcon color="#fff" />
                            </span>
                          )}
                          {isEnrolled && !isDone && (
                            <span
                              className="absolute top-1 right-1.5 rounded-full px-1 text-[8px] font-bold text-white bg-sky-600"
                              title="Asignatura matriculada / en curso"
                            >
                              CURSO
                            </span>
                          )}
                          {isAvailable && !isDone && !isEnrolled && (
                            <span className="absolute top-1 right-1.5 rounded-full"
                              style={{ width: 6, height: 6, background: "#4a9ebe" }} />
                          )}

                          <span className="block text-xs leading-snug pr-1" style={{ color: isLocked && !isDone ? "#888" : "#111", fontWeight: isDone ? 600 : 400 }}>
                            {course.name}
                          </span>
                          <span className="mt-0.5 block text-xs font-bold" style={{ color: isLocked && !isDone ? "#aaa" : "#111" }}>
                            ({course.credits})
                          </span>
                          {isLocked && !isDone && (
                            <span className="mt-0.5 block text-[10px]" style={{ color: "#bbb" }}>
                              {missing.length > 0 && `${missing.length} previa${missing.length > 1 ? "s" : ""}`}
                              {missing.length > 0 && creditsNeeded > 0 && " · "}
                              {creditsNeeded > 0 && `${creditsNeeded} cr.`}
                            </span>
                          )}
                        </button>

                        {/* Quick action to toggle 'en curso' when available or unlocked */}
                        {!isDone && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleEnrolled(course.id);
                            }}
                            className={`absolute -bottom-2.5 left-1/2 -translate-x-1/2 z-10 rounded-full px-2 py-0.5 text-[9px] font-bold shadow-xs transition-colors ${
                              isEnrolled
                                ? "bg-sky-600 text-white hover:bg-sky-700"
                                : "bg-white text-slate-600 border border-slate-300 hover:bg-slate-100"
                            }`}
                            title={isEnrolled ? "Quitar de matriculadas" : "Marcar como cursando este semestre"}
                          >
                            {isEnrolled ? "✓ En curso" : "+ Cursando"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-5 px-6 py-3 border-t flex-wrap" style={{ borderColor: "#e0e0e0" }}>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm" style={{ background: GREEN }} />
              <span className="text-[10.5px] text-gray-500">Aprobada</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm bg-sky-600 text-white text-[8px] font-bold text-center leading-3">C</span>
              <span className="text-[10.5px] text-gray-500">En curso</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-full" style={{ background: "#4a9ebe" }} />
              <span className="text-[10.5px] text-gray-500">Disponible</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="inline-block w-3 h-3 rounded-sm border" style={{ background: "#fff", borderColor: "#ccc" }} />
              <span className="text-[10.5px] text-gray-500">Bloqueada</span>
            </div>
            <div className="w-px h-4" style={{ background: "#e0e0e0" }} />
            {[
              { color: ARROW_COLOR, label: "Flujo normal" },
              { color: ARROW_CROSS_COLOR, label: "Se cruzan" },
              { color: "#c0392b", label: "Prerrequisito" },
              { color: GREEN, label: "Desbloquea" },
            ].map(({ color, label }) => (
              <div key={label} className="flex items-center gap-1.5">
                <svg width="28" height="10">
                  <line x1="0" y1="5" x2="20" y2="5" stroke={color} strokeWidth="2" />
                  <polygon points="20 1, 28 5, 20 9" fill={color} />
                </svg>
                <span className="text-[10.5px] text-gray-500">{label}</span>
              </div>
            ))}
            <span className="text-[10px] text-gray-400 ml-auto italic">
              Ctrl+K: Buscar · Clic tarjeta: Aprobar · Botón "+ Cursando": Matricular
            </span>
          </div>
        </div>
      </div>

      <CourseSearchModal
        plan={plan}
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectCourse={scrollToCourse}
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
