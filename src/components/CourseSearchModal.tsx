import { useEffect, useRef, useState } from "react";
import { COURSE_AREAS, type CareerPlan, type Course } from "@/data/curriculum";

interface CourseSearchModalProps {
  plan: CareerPlan;
  isOpen: boolean;
  onClose: () => void;
  onSelectCourse: (courseId: string) => void;
  approved: Set<string>;
  enrolled: Set<string>;
}

export default function CourseSearchModal({
  plan,
  isOpen,
  onClose,
  onSelectCourse,
  approved,
  enrolled,
}: CourseSearchModalProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const normalizedQuery = query.toLowerCase().trim();
  const filteredCourses = plan.allCourses.filter((course) => {
    if (!normalizedQuery) return true;
    const nameMatch = course.name.toLowerCase().includes(normalizedQuery);
    const idMatch = course.id.toLowerCase().includes(normalizedQuery);
    const sem = plan.semesterOfCourse.get(course.id);
    const semMatch = sem ? `semestre ${sem}`.includes(normalizedQuery) || `${sem}` === normalizedQuery : false;
    return nameMatch || idMatch || semMatch;
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Buscar asignatura"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-16 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center border-b border-slate-200 px-4 py-3 bg-slate-50">
          <svg className="size-5 text-slate-400 mr-2.5" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
              clipRule="evenodd"
            />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, código o semestre (ej. Cálculo, 3, circdc)..."
            className="flex-1 bg-transparent text-sm text-slate-800 placeholder-slate-400 outline-none"
            onKeyDown={(e) => {
              if (e.key === "Escape") onClose();
              if (e.key === "Enter" && filteredCourses.length > 0) {
                onSelectCourse(filteredCourses[0].id);
                onClose();
              }
            }}
          />
          <kbd className="hidden rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px] font-mono text-slate-500 sm:inline-block">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-2 divide-y divide-slate-100">
          {filteredCourses.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">
              No se encontraron asignaturas con "{query}".
            </div>
          ) : (
            filteredCourses.map((course) => {
              const sem = plan.semesterOfCourse.get(course.id);
              const isApproved = approved.has(course.id);
              const isEnrolled = enrolled.has(course.id);
              const isUnlocked = plan.isCourseUnlocked(course.id, approved);
              const areaInfo = course.area ? COURSE_AREAS[course.area] : null;

              return (
                <button
                  key={course.id}
                  type="button"
                  onClick={() => {
                    onSelectCourse(course.id);
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left rounded-lg hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-800 truncate">
                        {course.name}
                      </span>
                      {areaInfo && (
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                          style={{ background: areaInfo.badgeBg, color: areaInfo.badgeText }}
                        >
                          {areaInfo.shortLabel}
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2">
                      <span>Semestre {sem}</span>
                      <span>·</span>
                      <span>{course.credits} créditos</span>
                      {plan.prereqsOf(course.id).length > 0 && (
                        <>
                          <span>·</span>
                          <span>{plan.prereqsOf(course.id).length} prerrequisito(s)</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isApproved && (
                      <span className="rounded bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-800">
                        Aprobada
                      </span>
                    )}
                    {isEnrolled && !isApproved && (
                      <span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800">
                        En curso
                      </span>
                    )}
                    {!isApproved && !isEnrolled && isUnlocked && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                        Disponible
                      </span>
                    )}
                    {!isApproved && !isEnrolled && !isUnlocked && (
                      <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                        Bloqueada
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
        <div className="border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-400 flex justify-between items-center">
          <span>{filteredCourses.length} materias listadas</span>
          <span>Presiona Enter para seleccionar o Esc para salir</span>
        </div>
      </div>
    </div>
  );
}
