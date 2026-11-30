import type { CareerPlan } from "@/data/curriculum";

export default function PlanNotice({ plan, saveError }: { plan: CareerPlan; saveError: boolean }) {
  return (
    <div className="plan-notice flex items-start gap-2.5 border-b border-sky-100 px-4 py-2.5 text-sm text-slate-700 sm:px-6">
      <svg className="mt-0.5 size-4 shrink-0 text-sky-600" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zm-2 3a.75.75 0 000 1.5h.25v3H9a.75.75 0 000 1.5h2a.75.75 0 000-1.5h-.25V9.75A.75.75 0 0010 9H9z" clipRule="evenodd" />
      </svg>
      <div>
      <p>
        El plan del proyecto puede diferir del pensum correspondiente a tu cohorte.{" "}
        <a href={plan.referenceUrl} target="_blank" rel="noreferrer" className="font-semibold text-[#1a4c5e] underline underline-offset-2">
          Consultar el programa publicado por la Universidad del Magdalena
        </a>
      </p>
      {saveError && <p role="alert" className="mt-1 text-red-800">El navegador no pudo guardar el avance. Los cambios quedarán en esta página mientras siga abierta.</p>}
      </div>
    </div>
  );
}
