import { useRef, useState } from "react";
import type {
  ProgressExportPayload,
  ScheduleSlot,
  SemesterCourseCutMaxima,
  SemesterCourseGrades,
} from "@/lib/progress";
import type { CareerPlan } from "@/data/curriculum";

interface ExportImportModalProps {
  plan: CareerPlan;
  isOpen: boolean;
  onClose: () => void;
  getExportData: () => ProgressExportPayload;
  hasBackup: boolean;
  lastSavedAt: string | null;
  onRestoreBackup: () => boolean;
  onImport: (data: {
    approved?: string[];
    enrolled?: string[];
    grades?: Record<string, number[]>;
    currentSemesterGrades?: Record<string, SemesterCourseGrades>;
    currentSemesterCutMaxima?: Record<string, SemesterCourseCutMaxima>;
    schedules?: Record<string, ScheduleSlot[]>;
    version?: number;
  }) => void;
}

export default function ExportImportModal({
  plan,
  isOpen,
  onClose,
  getExportData,
  hasBackup,
  lastSavedAt,
  onRestoreBackup,
  onImport,
}: ExportImportModalProps) {
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleDownload = () => {
    try {
      const data = getExportData();
      const jsonString = JSON.stringify(data, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `avance-${plan.id}-${date}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ type: "success", message: "Archivo de respaldo descargado con éxito." });
    } catch {
      setFeedback({ type: "error", message: "No se pudo generar el archivo de respaldo." });
    }
  };

  const handleCopyJson = async () => {
    try {
      const data = getExportData();
      await navigator.clipboard.writeText(JSON.stringify(data, null, 2));
      setFeedback({ type: "success", message: "Copia JSON guardada en tu portapapeles." });
    } catch {
      setFeedback({ type: "error", message: "No se pudo copiar al portapapeles." });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        const parsed = JSON.parse(text);

        if (!parsed || typeof parsed !== "object") {
          throw new Error("Formato inválido");
        }

        if (parsed.careerId && parsed.careerId !== plan.id) {
          const confirmDiff = window.confirm(
            `El archivo exportado pertenece a la carrera "${parsed.careerId}", pero estás en "${plan.id}". ¿Deseas importar las materias que coincidan?`
          );
          if (!confirmDiff) return;
        }

        onImport({
          approved: Array.isArray(parsed.approved) ? parsed.approved : [],
          enrolled: Array.isArray(parsed.enrolled) ? parsed.enrolled : [],
          grades: parsed.grades && typeof parsed.grades === "object" ? parsed.grades : {},
          currentSemesterGrades: parsed.currentSemesterGrades && typeof parsed.currentSemesterGrades === "object" ? parsed.currentSemesterGrades : {},
          currentSemesterCutMaxima: parsed.currentSemesterCutMaxima && typeof parsed.currentSemesterCutMaxima === "object" ? parsed.currentSemesterCutMaxima : {},
          schedules: parsed.schedules && typeof parsed.schedules === "object" ? parsed.schedules : {},
          version: typeof parsed.version === "number" ? parsed.version : undefined,
        });

        setFeedback({ type: "success", message: "¡Avance y notas importados con éxito!" });
      } catch {
        setFeedback({ type: "error", message: "El archivo no contiene un JSON válido de respaldo." });
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };
    reader.readAsText(file);
  };

  const handleRestoreBackup = () => {
    const confirmed = window.confirm(
      "Se reemplazará el avance actual por la copia local anterior. El estado actual quedará como copia de recuperación. ¿Deseas continuar?"
    );
    if (!confirmed) return;
    const restored = onRestoreBackup();
    setFeedback(
      restored
        ? { type: "success", message: "Copia local anterior restaurada correctamente." }
        : { type: "error", message: "No se encontró una copia local válida para restaurar." }
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      className="modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="modal-surface w-full max-w-md bg-white p-6 text-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 id="modal-title" className="text-lg font-bold text-[#1a4c5e]">
            Respaldo de avance · {plan.shortName}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Cerrar modal"
          >
            ✕
          </button>
        </div>

        <p className="mt-3 text-sm text-slate-600">
          Descarga una copia de seguridad con tus materias aprobadas, inscritas y notas para llevarla a otro dispositivo o navegador.
        </p>
        {lastSavedAt && (
          <p className="mt-1 text-xs text-slate-500">
            Último guardado local: {new Date(lastSavedAt).toLocaleString("es-CO")}
          </p>
        )}

        {feedback && (
          <div
            className={`mt-3 rounded-md p-2.5 text-xs font-semibold ${
              feedback.type === "success" ? "bg-green-50 text-green-800 border border-green-200" : "bg-red-50 text-red-800 border border-red-200"
            }`}
          >
            {feedback.message}
          </div>
        )}

        <div className="mt-5 space-y-3">
          <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-700 mb-1">Exportar avance actual</h3>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownload}
                className="flex-1 rounded-md bg-[#1a4c5e] px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#143c4a]"
              >
                Descargar archivo .json
              </button>
              <button
                type="button"
                onClick={handleCopyJson}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                title="Copiar texto JSON al portapapeles"
              >
                Copiar JSON
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
            <h3 className="text-sm font-bold text-slate-700 mb-1">Importar respaldo previo</h3>
            <p className="text-xs text-slate-500 mb-2">
              Selecciona un archivo JSON exportado previamente en esta app.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="block w-full text-xs text-slate-500 file:mr-2 file:rounded file:border-0 file:bg-white file:px-2.5 file:py-1.5 file:text-xs file:font-bold file:text-[#1a4c5e] file:border-slate-300 file:border hover:file:bg-slate-100"
            />
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
            <h3 className="mb-1 text-sm font-bold text-amber-950">Copia local de recuperación</h3>
            <p className="mb-2 text-xs text-amber-900">
              La app conserva el estado anterior de esta carrera antes de cada cambio.
            </p>
            <button
              type="button"
              disabled={!hasBackup}
              onClick={handleRestoreBackup}
              className="min-h-10 w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-xs font-bold text-amber-950 hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {hasBackup ? "Restaurar copia anterior" : "Aún no hay una copia anterior"}
            </button>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-4 py-1.5 text-sm font-semibold text-slate-600 hover:bg-slate-100"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
