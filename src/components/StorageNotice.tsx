import type { StorageNotice as StorageNoticeData } from "@/lib/progress";

export default function StorageNotice({
  saveError,
  notice,
  onDismiss,
}: {
  saveError: boolean;
  notice: StorageNoticeData | null;
  onDismiss: () => void;
}) {
  if (!saveError && !notice) return null;

  const isError = saveError;
  const isWarning = notice?.type === "warning";
  const colors = isError
    ? "border-red-200 bg-red-50 text-red-900"
    : isWarning
      ? "border-amber-200 bg-amber-50 text-amber-950"
      : "border-sky-200 bg-sky-50 text-sky-900";

  return (
    <div
      role={isError || isWarning ? "alert" : "status"}
      className={`flex items-start justify-between gap-3 border-b px-4 py-2 text-xs sm:px-6 ${colors}`}
    >
      <p>
        {isError
          ? "El navegador no pudo guardar el avance. Exporta un respaldo antes de cerrar esta página."
          : notice?.message}
      </p>
      {!isError && notice && (
        <button
          type="button"
          onClick={onDismiss}
          className="min-h-7 shrink-0 rounded px-2 font-bold underline underline-offset-2"
          aria-label="Cerrar aviso de almacenamiento"
        >
          Cerrar
        </button>
      )}
    </div>
  );
}
