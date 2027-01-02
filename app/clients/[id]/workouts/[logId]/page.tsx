import Link from "next/link";
import {
  ArrowLeft,
  Check,
  Circle,
  Clock3,
  Dumbbell,
} from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

type WorkoutExercise = {
  id: string;
  workout_id: string;
  exercise_name: string;
  sets: number | null;
  reps: number | null;
  weight: number | null;
  position: number | null;
};

type WorkoutSetLog = {
  id: string;
  workout_log_id: string;
  workout_exercise_id: string;
  set_number: number;
  reps_completed: number;
  weight_used: number | null;
  created_at: string;
};

export default async function ClientWorkoutHistoryPage({
  params,
}: {
  params: Promise<{ id: string; logId: string }>;
}) {
  const { id: clientId, logId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) {
    redirect("/login");
  }

  if (profile.role === "client") {
    redirect("/client");
  }

  if (profile.role !== "trainer") {
    redirect("/login");
  }

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, full_name")
    .eq("id", clientId)
    .eq("trainer_id", user.id)
    .single();

  if (clientError || !client) {
    notFound();
  }

  const { data: workoutLog, error: logError } = await supabase
    .from("workout_logs")
    .select("id, workout_id, completed_at")
    .eq("id", logId)
    .eq("client_id", client.id)
    .single();

  if (logError || !workoutLog) {
    notFound();
  }

  const { data: workout, error: workoutError } = await supabase
    .from("workouts")
    .select("id, title, description")
    .eq("id", workoutLog.workout_id)
    .single();

  if (workoutError || !workout) {
    notFound();
  }

  const { data: exercises, error: exercisesError } = await supabase
    .from("workout_exercises")
    .select("id, workout_id, exercise_name, sets, reps, weight, position")
    .eq("workout_id", workout.id)
    .order("position", { ascending: true });

  if (exercisesError) {
    throw new Error("Не удалось загрузить упражнения тренировки.");
  }

  const exerciseIds = (exercises ?? []).map((exercise) => exercise.id);

  const { data: setLogs, error: setLogsError } = exerciseIds.length
    ? await supabase
        .from("workout_set_logs")
        .select(
          "id, workout_log_id, workout_exercise_id, set_number, reps_completed, weight_used, created_at"
        )
        .eq("workout_log_id", workoutLog.id)
        .in("workout_exercise_id", exerciseIds)
        .order("set_number", { ascending: true })
    : { data: [], error: null };

  if (setLogsError) {
    throw new Error("Не удалось загрузить результаты подходов.");
  }

  const completedSets = (setLogs ?? []) as WorkoutSetLog[];
  const workoutExercises = (exercises ?? []) as WorkoutExercise[];

  const totalSets = workoutExercises.reduce(
    (total, exercise) => total + (exercise.sets ?? 0),
    0
  );
  const completedCount = completedSets.length;
  const percentage = totalSets
    ? Math.min(100, Math.round((completedCount / totalSets) * 100))
    : 0;

  const completedAt = workoutLog.completed_at
    ? new Date(workoutLog.completed_at).toLocaleString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "Дата не указана";

  return (
    <main className="min-h-screen text-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <Link
          href={`/clients/${client.id}`}
          className="mb-7 inline-flex items-center gap-2 text-sm text-white/55 transition hover:text-white"
        >
          <ArrowLeft size={17} />
          К карточке клиента
        </Link>

        <header className="mb-8">
          <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-violet-300">
            <Dumbbell size={15} />
            История тренировки
          </div>

          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {workout.title}
          </h1>

          <p className="mt-2 text-sm text-white/50">
            Клиент: {client.full_name}
          </p>

          {workout.description ? (
            <p className="mt-4 max-w-3xl text-sm leading-6 text-white/65">
              {workout.description}
            </p>
          ) : null}
        </header>

        <section className="mb-8 grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
            <div className="mb-3 flex items-center gap-2 text-sm text-white/50">
              <Clock3 size={16} />
              Дата выполнения
            </div>
            <strong className="text-base font-semibold">{completedAt}</strong>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
            <div className="mb-3 flex items-center gap-2 text-sm text-white/50">
              <Check size={16} />
              Выполнено подходов
            </div>
            <strong className="text-2xl font-semibold tabular-nums">
              {completedCount}
              <span className="ml-1 text-base font-normal text-white/40">
                / {totalSets}
              </span>
            </strong>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.035] p-5">
            <div className="mb-3 text-sm text-white/50">Прогресс тренировки</div>
            <strong className="text-2xl font-semibold tabular-nums">
              {percentage}%
            </strong>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-violet-500"
                style={{ width: `${percentage}%` }}
              />
            </div>
          </div>
        </section>

        <section>
          <div className="mb-4">
            <h2 className="text-xl font-semibold">Упражнения</h2>
            <p className="mt-1 text-sm text-white/45">
              План и фактические результаты каждого подхода
            </p>
          </div>

          {workoutExercises.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.025] px-5 py-12 text-center">
              <Dumbbell className="mx-auto mb-3 text-white/30" size={30} />
              <strong className="text-sm font-medium">
                В этой тренировке пока нет упражнений
              </strong>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {workoutExercises.map((exercise, index) => {
                const exerciseLogs = completedSets.filter(
                  (set) => set.workout_exercise_id === exercise.id
                );

                return (
                  <article
                    key={exercise.id}
                    className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.025]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-4">
                      <div>
                        <div className="mb-1 text-xs text-white/35">
                          УПРАЖНЕНИЕ {index + 1}
                        </div>
                        <h3 className="text-base font-semibold">
                          {exercise.exercise_name}
                        </h3>
                      </div>

                      <div className="flex flex-wrap gap-2 text-xs text-white/55">
                        <span className="rounded-lg bg-white/[0.06] px-3 py-2">
                          План: {exercise.sets ?? 0} подходов
                        </span>
                        <span className="rounded-lg bg-white/[0.06] px-3 py-2">
                          {exercise.reps ?? "—"} повторений
                        </span>
                        <span className="rounded-lg bg-white/[0.06] px-3 py-2">
                          {exercise.weight ?? "—"} кг
                        </span>
                      </div>
                    </div>

                    <div className="divide-y divide-white/[0.06]">
                      {Array.from(
                        { length: exercise.sets ?? 0 },
                        (_, setIndex) => {
                          const setNumber = setIndex + 1;
                          const result = exerciseLogs.find(
                            (set) => set.set_number === setNumber
                          );

                          return (
                            <div
                              key={setNumber}
                              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 sm:grid-cols-[1fr_1fr_1fr_auto]"
                            >
                              <div className="flex items-center gap-3">
                                {result ? (
                                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                                    <Check size={15} />
                                  </span>
                                ) : (
                                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-white/25">
                                    <Circle size={14} />
                                  </span>
                                )}
                                <span className="text-sm text-white/75">
                                  Подход {setNumber}
                                </span>
                              </div>

                              <div className="text-sm text-white/65">
                                <span className="text-white/35 sm:hidden">
                                  Повторения:{" "}
                                </span>
                                {result
                                  ? `${result.reps_completed} повторений`
                                  : "—"}
                              </div>

                              <div className="text-sm text-white/65">
                                <span className="text-white/35 sm:hidden">
                                  Вес:{" "}
                                </span>
                                {result?.weight_used != null
                                  ? `${result.weight_used} кг`
                                  : result
                                    ? "Без веса"
                                    : "—"}
                              </div>

                              <span
                                className={`justify-self-end rounded-lg px-2.5 py-1 text-xs ${
                                  result
                                    ? "bg-emerald-500/10 text-emerald-400"
                                    : "bg-white/[0.05] text-white/35"
                                }`}
                              >
                                {result ? "Выполнен" : "Не выполнен"}
                              </span>
                            </div>
                          );
                        }
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
