import { INK, type CareerId } from "@/data/curriculum";
import { careerRoute, Link } from "@/lib/router";

const views = [
  { id: "malla", label: "Malla" },
  { id: "semestre", label: "Mi Semestre" },
  { id: "avance", label: "Avance" },
] as const;

interface SiteHeaderProps {
  careerId: CareerId;
  view: typeof views[number]["id"];
  title: string;
  note: string;
  referenceUrl?: string;
  onOpenSearch?: () => void;
  onOpenExportImport?: () => void;
}

export default function SiteHeader({
  careerId,
  view,
  title,
  note,
  referenceUrl,
  onOpenSearch,
  onOpenExportImport,
}: SiteHeaderProps) {
  return (
    <header
      className="flex flex-none items-center justify-between gap-3 px-4 py-2.5 text-white sm:px-6"
      style={{ background: INK }}
    >
      {/* Lado izquierdo: Botón Inicio (casa) + Título y carrera */}
      <div className="flex items-center gap-3 min-w-0">
        <Link
          to="/"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white/90 hover:bg-white/20 transition-colors"
          title="Volver a la página principal"
          aria-label="Página principal"
        >
          <svg className="size-4.5" viewBox="0 0 20 20" fill="currentColor">
            <path
              fillRule="evenodd"
              d="M9.293 2.293a1 1 0 011.414 0l7 7A1 1 0 0117 11h-1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-3a1 1 0 00-1-1H9a1 1 0 00-1 1v3a1 1 0 01-1 1H5a1 1 0 01-1-1v-6H3a1 1 0 01-.707-1.707l7-7z"
              clipRule="evenodd"
            />
          </svg>
        </Link>

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="text-base sm:text-lg font-bold leading-tight truncate">{title}</h1>
            {referenceUrl && (
              <a
                href={referenceUrl}
                target="_blank"
                rel="noreferrer"
                className="text-white/60 hover:text-white transition-colors"
                title="Consultar programa oficial en la Universidad del Magdalena"
                aria-label="Programa oficial de la Universidad del Magdalena"
              >
                <svg className="size-3.5" viewBox="0 0 20 20" fill="currentColor">
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a.75.75 0 000 1.5h.253a.25.25 0 01.244.304l-.459 2.066A1.75 1.75 0 0010.747 15H11a.75.75 0 000-1.5h-.253a.25.25 0 01-.244-.304l.459-2.066A1.75 1.75 0 009.253 9H9z"
                    clipRule="evenodd"
                  />
                </svg>
              </a>
            )}
          </div>
          <p className="text-xs text-white/70 truncate">{note}</p>
        </div>
      </div>

      {/* Lado derecho: Acciones minimalistas (Buscar icon, Respaldo icon) + Tabs */}
      <div className="flex items-center gap-1.5 shrink-0">
        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-8 items-center gap-1.5 rounded-md bg-white/10 px-2.5 text-xs text-white/90 hover:bg-white/20 transition-colors"
            title="Buscar asignaturas (Ctrl+K)"
            aria-label="Buscar asignaturas"
          >
            <svg className="size-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
            <span className="hidden sm:inline">Buscar</span>
            <kbd className="hidden rounded bg-black/25 px-1 py-0.2 text-[9px] font-mono text-white/80 md:inline-block">
              Ctrl+K
            </kbd>
          </button>
        )}

        {onOpenExportImport && (
          <button
            type="button"
            onClick={onOpenExportImport}
            className="flex h-8 items-center gap-1.5 rounded-md bg-white/10 px-2 text-xs text-white/90 hover:bg-white/20 transition-colors"
            title="Exportar o importar avance"
            aria-label="Exportar o importar avance"
          >
            <svg className="size-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path d="M10.75 2.75a.75.75 0 00-1.5 0v8.614L6.295 8.235a.75.75 0 10-1.09 1.03l4.25 4.5a.75.75 0 001.09 0l4.25-4.5a.75.75 0 00-1.09-1.03l-2.955 3.129V2.75z" />
              <path d="M3.5 12.75a.75.75 0 00-1.5 0v2.5A2.75 2.75 0 004.75 18h10.5A2.75 2.75 0 0018 15.25v-2.5a.75.75 0 00-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5z" />
            </svg>
            <span className="hidden sm:inline">Respaldo</span>
          </button>
        )}

        {/* Tabs: Malla / Mi Semestre / Avance */}
        <nav aria-label="Secciones" className="flex shrink-0 gap-1 ml-1">
          {views.map((tab) => (
            <Link
              key={tab.id}
              to={careerRoute(careerId, tab.id)}
              aria-current={view === tab.id ? "page" : undefined}
              className={`inline-flex h-8 items-center rounded-md px-2.5 text-xs font-bold transition-colors ${
                view === tab.id ? "bg-white text-[#1a4c5e]" : "text-white/80 hover:bg-white/10"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
