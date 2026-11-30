import { useState } from "react";

export default function ProgressReset({ reset, career }: { reset: () => void; career: string }) {
  const [confirm, setConfirm] = useState(false);

  if (!confirm) {
    return (
      <button type="button" onClick={() => setConfirm(true)} className="reset-button min-h-10 px-3 text-xs font-semibold text-red-800">
        Reiniciar avance
      </button>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-red-100 bg-red-50/70 px-3 py-2 text-xs shadow-sm">
      <span>¿Borrar el avance y las notas de {career} en este navegador?</span>
      <button type="button" onClick={() => { reset(); setConfirm(false); }} className="min-h-9 rounded-lg bg-red-700 px-3 font-bold text-white">
        Sí, borrar
      </button>
      <button type="button" onClick={() => setConfirm(false)} className="min-h-9 rounded-lg px-3 font-semibold text-slate-700 hover:bg-white">
        Cancelar
      </button>
    </div>
  );
}
