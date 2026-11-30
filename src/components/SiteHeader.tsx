import { CAREER_LIST, INK, isCareerId, type CareerId } from "@/data/curriculum";
import { careerRoute, Link, navigate } from "@/lib/router";

const views = [
  { id: "malla", label: "Malla" },
  { id: "avance", label: "Avance" },
] as const;

interface SiteHeaderProps {
  careerId: CareerId;
  view: typeof views[number]["id"];
  title: string;
  note: string;
  onOpenSearch?: () => void;
  onOpenExportImport?: () => void;
}

export default function SiteHeader({
  careerId,
  view,
  title,
  note,
  onOpenSearch,
  onOpenExportImport,
}: SiteHeaderProps) {
  return (
    <header className="flex flex-none flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3 text-white sm:px-6" style={{ background: INK }}>
      <div className="min-w-0">
        <Link to="/" className="inline-flex min-h-8 items-center text-sm font-semibold text-white/85 hover:underline">
          Malla interactiva Unimagdalena
        </Link>
        <h1 className="text-xl font-bold leading-tight">{title}</h1>
        <p className="mt-1 text-sm text-white/80">{note}</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex min-h-10 items-center gap-2 rounded-md border border-white/25 bg-white/10 px-3 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            title="Buscar materias (Ctrl+K o Cmd+K)"
          >
            <svg className="size-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
            <span>Buscar</span>
            <kbd className="hidden rounded bg-black/25 px-1 py-0.5 text-[10px] font-mono sm:inline-block">
              Ctrl+K
            </kbd>
          </button>
        )}

        {onOpenExportImport && (
          <button
            type="button"
            onClick={onOpenExportImport}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
            title="Exportar o importar avance"
          >
            <svg className="size-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" />
              <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
            </svg>
            <span className="hidden sm:inline">Respaldo</span>
          </button>
        )}

        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          <label className="min-w-0 flex-1 sm:flex-none">
            <span className="sr-only">Cambiar carrera</span>
            <select
              value={careerId}
              onChange={(event) => {
                const id = event.target.value;
                if (isCareerId(id)) navigate(careerRoute(id, view));
              }}
              className="app-select w-full min-h-10 max-w-full rounded-md border border-white/35 bg-[#174354] pl-2 pr-7 text-xs sm:text-sm text-white"
            >
              {CAREER_LIST.map((career) => (
                <option key={career.id} value={career.id}>{career.shortName}</option>
              ))}
            </select>
          </label>
          <nav aria-label="Secciones de la carrera" className="flex shrink-0 gap-1">
            {views.map((tab) => (
              <Link
                key={tab.id}
                to={careerRoute(careerId, tab.id)}
                aria-current={view === tab.id ? "page" : undefined}
                className={`inline-flex min-h-10 items-center rounded-md px-2.5 text-xs sm:text-sm font-bold sm:px-3 ${view === tab.id ? "bg-white text-[#1a4c5e]" : "text-white hover:bg-white/10"}`}
              >
                {tab.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
