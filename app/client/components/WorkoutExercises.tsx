
"use client";

import { useRef, useState } from "react";
import { Check, LoaderCircle, Minus, Plus } from "lucide-react";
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
  reps_completed: number;
  weight_used: number | null;
};

type Props = {
  workoutId: string;
  clientId: string;
  initialWorkoutLogId: string | null;
  exercises: Exercise[];
  initialCompletedSets: CompletedSet[];
};

type SetValues = {
  reps: string;
  weight: string;
};

export default function WorkoutExercises({
  workoutId,
  clientId,
  initialWorkoutLogId,
  exercises,
  initialCompletedSets,
}: Props) {
  const [workoutLogId, setWorkoutLogId] = useState(initialWorkoutLogId);

  const workoutLogIdRef = useRef<string | null>(initialWorkoutLogId);
  const workoutLogPromiseRef = useRef<Promise<string> | null>(null);

  const [completedSets, setCompletedSets] = useState(
    new Set(
      initialCompletedSets.map(
        (item) => `${item.workout_exercise_id}-${item.set_number}`,
      ),
    ),
  );

  const [setValues, setSetValues] = useState<Record<string, SetValues>>(() => {
    const values: Record<string, SetValues> = {};

    initialCompletedSets.forEach((item) => {
      const key = `${item.workout_exercise_id}-${item.set_number}`;

      values[key] = {
        reps: String(item.reps_completed),
        weight: item.weight_used === null ? "" : String(item.weight_used),
      };
    });

    return values;
  });

  const [loadingSets, setLoadingSets] = useState(new Set<string>());
  const [error, setError] = useState("");

  async function getWorkoutLogId() {
    if (workoutLogIdRef.current) {
      return workoutLogIdRef.current;
    }

    if (!workoutLogPromiseRef.current) {
      workoutLogPromiseRef.current = (async () => {
        const supabase = createClient();

        const { data, error: logError } = await supabase
          .from("workout_logs")
          .insert({
            workout_id: workoutId,
            client_id: clientId,
          })
          .select("id")
          .single();

        if (logError) throw logError;

        workoutLogIdRef.current = data.id;
        setWorkoutLogId(data.id);

        return data.id;
      })();
    }

    try {
      return await workoutLogPromiseRef.current;
    } finally {
      workoutLogPromiseRef.current = null;
    }
  }

  function updateSetValue(
    key: string,
    field: keyof SetValues,
    value: string,
  ) {
    setSetValues((prev) => ({
      ...prev,
      [key]: {
        reps: prev[key]?.reps ?? "",
        weight: prev[key]?.weight ?? "",
        [field]: value,
      },
    }));
  }

  async function toggleSet(exercise: Exercise, setNumber: number) {
    const key = `${exercise.id}-${setNumber}`;

    if (loadingSets.has(key)) return;

    const values = setValues[key] ?? {
      reps: String(exercise.reps ?? ""),
      weight: exercise.weight === null ? "" : String(exercise.weight),
    };

    const reps = Number(values.reps);
    const weight = values.weight === "" ? null : Number(values.weight);

    if (!completedSets.has(key)) {
      if (!values.reps.trim() || !Number.isInteger(reps) || reps < 1) {
        setError("Укажи корректное количество повторений.");
        return;
      }

      if (
        weight !== null &&
        (!Number.isFinite(weight) || weight < 0)
      ) {
        setError("Укажи корректный вес.");
        return;
      }
    }

    setLoadingSets((prev) => new Set(prev).add(key));
    setError("");

    const supabase = createClient();
    const isCompleted = completedSets.has(key);

    try {
      const activeWorkoutLogId = isCompleted
        ? workoutLogIdRef.current
        : await getWorkoutLogId();

      if (!activeWorkoutLogId) {
        throw new Error("Не найдена запись тренировки.");
      }

      if (isCompleted) {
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
            reps_completed: reps,
            weight_used: weight,
          });

        if (insertError) throw insertError;

        setCompletedSets((prev) => new Set(prev).add(key));

        setSetValues((prev) => ({
          ...prev,
          [key]: values,
        }));
      }
    } catch (err) {
      console.error("Ошибка сохранения подхода:", err);
      setError("Не удалось сохранить подход. Попробуй ещё раз.");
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
                    План: {exercise.sets ?? "—"} подхода ·{" "}
                    {exercise.reps ?? "—"} повторений ·{" "}
                    {exercise.weight !== null
                      ? `${exercise.weight} кг`
                      : "Без веса"}
                  </span>

                  {setCount > 0 && (
                    <div className="mt-4 space-y-3">
                      {Array.from(
                        { length: setCount },
                        (_, i) => i + 1,
                      ).map((setNumber) => {
                        const key = `${exercise.id}-${setNumber}`;
                        const completed = completedSets.has(key);
                        const loading = loadingSets.has(key);

                        const values = setValues[key] ?? {
                          reps: String(exercise.reps ?? ""),
                          weight:
                            exercise.weight === null
                              ? ""
                              : String(exercise.weight),
                        };

                        return (
                          <div
                            key={setNumber}
                            className={`rounded-xl border p-3 transition ${
                              completed
                                ? "border-emerald-500/20 bg-emerald-500/[0.05]"
                                : "border-white/[0.06] bg-white/[0.02]"
                            }`}
                          >
                            <div className="mb-3 flex items-center justify-between">
                              <span className="text-xs font-semibold text-slate-300">
                                Подход {setNumber}
                              </span>

                              {completed && (
                                <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                                  <Check size={13} />
                                  Выполнен
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                              <label className="block">
                                <span className="mb-1.5 block text-[11px] text-slate-500">
                                  Повторения
                                </span>

                                <input
                                  type="number"
                                  min="1"
                                  step="1"
                                  value={values.reps}
                                  disabled={completed || loading}
                                  onChange={(event) =>
                                    updateSetValue(
                                      key,
                                      "reps",
                                      event.target.value,
                                    )
                                  }
                                  className="w-full rounded-lg border border-white/10 bg-[#111a30] px-3 py-2 text-sm text-white outline-none transition focus:border-violet-500 disabled:opacity-60"
                                />
                              </label>

                              <label className="block">
                                <span className="mb-1.5 block text-[11px] text-slate-500">
                                  Вес, кг
                                </span>

                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  value={values.weight}
                                  disabled={completed || loading}
                                  onChange={(event) =>
                                    updateSetValue(
                                      key,
                                      "weight",
                                      event.target.value,
                                    )
                                  }
                                  placeholder="Без веса"
                                  className="w-full rounded-lg border border-white/10 bg-[#111a30] px-3 py-2 text-sm text-white outline-none transition focus:border-violet-500 disabled:opacity-60"
                                />
                              </label>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                toggleSet(exercise, setNumber)
                              }
                              disabled={loading}
                              className={`mt-3 flex w-full items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition disabled:cursor-wait disabled:opacity-60 ${
                                completed
                                  ? "border border-red-500/20 bg-red-500/10 text-red-400 hover:border-red-500/30 hover:bg-red-500/15 hover:text-red-300"
                                  : "bg-violet-500/15 text-violet-300 hover:bg-violet-500/25"
                              }`}
                            >
                              {loading ? (
                                <LoaderCircle
                                  size={14}
                                  className="animate-spin"
                                />
                              ) : completed ? (
                                <Minus size={14} />
                              ) : (
                                <Plus size={14} />
                              )}

                              {loading
                                ? "Сохраняем..."
                                : completed
                                  ? "Снять отметку"
                                  : "Отметить выполнение"}
                            </button>
                          </div>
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

      {error && <p className="text-xs text-red-400">{error}</p>}
    </div>
  );
}
