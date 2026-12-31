
"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Props = {
  workoutId: string;
  clientId: string;
  initialCompleted: boolean;
};

export default function WorkoutCompleteButton({
  workoutId,
  clientId,
  initialCompleted,
}: Props) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleComplete() {
    if (completed || loading) return;

    setLoading(true);
    setError("");

    const supabase = createClient();

    const { error } = await supabase.from("workout_logs").insert({
      workout_id: workoutId,
      client_id: clientId,
    });

    setLoading(false);

    if (error) {
      console.error("Ошибка отметки тренировки:", error);
      setError("Не удалось сохранить отметку.");
      return;
    }

    setCompleted(true);
  }

  return (
    <div className="shrink-0">
      <button
        type="button"
        onClick={handleComplete}
        disabled={completed || loading}
        className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
          completed
            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
            : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-emerald-500/40 hover:text-emerald-400"
        }`}
      >
        <span className={`flex h-4 w-4 items-center justify-center rounded border ${
          completed
            ? "border-emerald-500 bg-emerald-500 text-white"
            : "border-slate-500"
        }`}>
          {completed && <Check size={12} />}
        </span>

        {loading ? "Сохраняем..." : completed ? "Выполнено" : "Выполнено"}
      </button>

      {error && (
        <p className="mt-1 text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}
