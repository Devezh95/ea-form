
"use client";

import { useState } from "react";
import { Check, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Exercise = {
  id: string;
  exercise_name: string;
  sets: number | null;
  reps: number | null;
  weight: number | null;
  position: number;
};

type CompletedSet = {
  workout_exercise_id: string;
  set_number: number;
};

type Props = {
  workoutId: string;
  clientId: string;
  initialWorkoutLogId: string | null;
  exercises: Exercise[];
  initialCompletedSets: CompletedSet[];
};

export default function WorkoutExercises({
  workoutId,
  clientId,
  initialWorkoutLogId,
  exercises,
  initialCompletedSets,
}: Props) {
  const [workoutLogId, setWorkoutLogId] = useState(initialWorkoutLogId);

  const [completedSets, setCompletedSets] = useState(
    new Set(
      initialCompletedSets.map(
        (item) => `${item.workout_exercise_id}-${item.set_number}`,
      ),
    ),
  );

  const [loadingSets, setLoadingSets] = useState(new Set<string>());
  const [error, setError] = useState("");

  async function toggleSet(exercise: Exercise, setNumber: number) {
    const key = `${exercise.id}-${setNumber}`;

    if (loadingSets.has(key)) return;

    setLoadingSets((prev) => new Set(prev).add(key));
    setError("");

    const supabase = createClient();
    const isCompleted = completedSets.has(key);

    try {
      let activeWorkoutLogId = workoutLogId;

      if (!isCompleted && !activeWorkoutLogId) {
        const { data, error: logError } = await supabase
          .from("workout_logs")
          .insert({
            workout_id: workoutId,
            client_id: clientId,
          })
          .select("id")
          .single();

        if (logError) throw logError;

        activeWorkoutLogId = data.id;
        setWorkoutLogId(data.id);
      }

      if (isCompleted) {
        if (!activeWorkoutLogId) {
          throw new Error("Не найдена запись тренировки.");
        }

        const { error: deleteError } = await supabase
          .from("workout_set_logs")
          .delete()
          .eq("workout_log_id", activeWorkoutLogId)
          .eq("workout_exercise_id", exercise.id)
          .eq("set_number", setNumber);

        if (deleteError) throw deleteError;

        setCompletedSets((prev) => {
          const next = new Set(prev);
          next.delete(key);
          return next;
        });
      } else {
        const { error: insertError } = await supabase
          .from("workout_set_logs")
          .insert({
            workout_log_id: activeWorkoutLogId,
            workout_exercise_id: exercise.id,
            set_number: setNumber,
            reps_completed: exercise.reps ?? 0,
            weight_used: exercise.weight,
          });

        if (insertError) throw insertError;

        setCompletedSets((prev) => new Set(prev).add(key));
      }
    } catch (err) {
      console.error("Ошибка сохранения подхода:", err);
      setError("Не удалось сохранить отметку. Попробуй ещё раз.");
    } finally {
      setLoadingSets((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }

  return (
    <div className="space-y-3">
      {exercises.length === 0 ? (
        <p className="text-sm text-slate-500">
          Тренер пока не добавил упражнения.
        </p>
      ) : (
        exercises.map((exercise, index) => {
          const setCount = exercise.sets ?? 0;

          return (
            <div
              key={exercise.id}
              className="rounded-xl border border-white/[0.05] bg-[#0d1427] p-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-xs font-bold text-violet-400">
                  {index + 1}
                </div>

                <div className="min-w-0 flex-1">
                  <strong className="block text-sm">
                    {exercise.exercise_name}
                  </strong>

                  <span className="mt-1 block text-xs text-slate-400">
                    {exercise.sets ?? "—"} подхода ·{" "}
                    {exercise.reps ?? "—"} повторений ·{" "}
                    {exercise.weight !== null
                      ? `${exercise.weight} кг`
                      : "Без веса"}
                  </span>

                  {setCount > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {Array.from(
                        { length: setCount },
                        (_, i) => i + 1,
                      ).map((setNumber) => {
                        const key = `${exercise.id}-${setNumber}`;
                        const completed = completedSets.has(key);
                        const loading = loadingSets.has(key);

                        return (
                          <button
                            key={setNumber}
                            type="button"
                            onClick={() =>
                              toggleSet(exercise, setNumber)
                            }
                            disabled={loading}
                            aria-label={`Подход ${setNumber}: ${
                              completed ? "выполнен" : "не выполнен"
                            }`}
                            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition disabled:cursor-wait disabled:opacity-60 ${
                              completed
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-emerald-500/40 hover:text-emerald-400"
                            }`}
                          >
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${
                                completed
                                  ? "border-emerald-500 bg-emerald-500 text-white"
                                  : "border-slate-500"
                              }`}
                            >
                              {loading ? (
                                <LoaderCircle
                                  size={12}
                                  className="animate-spin"
                                />
                              ) : completed ? (
                                <Check size={12} />
                              ) : null}
                            </span>

                            Подход {setNumber}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}

      {error && (
        <p className="text-xs text-red-400">{error}</p>
      )}
    </div>
  );
}
