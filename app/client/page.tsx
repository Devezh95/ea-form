import { redirect } from "next/navigation";
import { CalendarDays, Dumbbell, UserRound } from "lucide-react";

import { createClient } from "@/lib/supabase/server";
import LogoutButton from "./LogoutButton";
import WorkoutExercises from "./components/WorkoutExercises";

type Workout = {
  id: string;
  title: string;
  description: string | null;
  scheduled_at: string | null;
};

type WorkoutExercise = {
  id: string;
  workout_id: string;
  exercise_name: string;
  sets: number | null;
  reps: number | null;
  weight: number | null;
  position: number;
};

type WorkoutLog = {
  id: string;
  workout_id: string;
};

type WorkoutSetLog = {
  workout_log_id: string;
  workout_exercise_id: string;
  set_number: number;
  reps_completed: number;
  weight_used: number | null;
};

function formatDate(value: string | null) {
  if (!value) return "Дата не назначена";

  return new Date(value).toLocaleString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function ClientDashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.id)
    .single();

  if (profileError || !profile) redirect("/login");

  if (profile.role !== "client") redirect("/");

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("id, full_name")
    .eq("user_id", user.id)
    .maybeSingle();

  if (clientError) {
    console.error("Ошибка загрузки профиля клиента:", clientError);
  }

  let workouts: Workout[] = [];
  let exercises: WorkoutExercise[] = [];
  let workoutLogs: WorkoutLog[] = [];
  let setLogs: WorkoutSetLog[] = [];
  let loadError = "";

  if (client) {
    const { data: workoutsData, error: workoutsError } = await supabase
      .from("workouts")
      .select("id, title, description, scheduled_at")
      .eq("client_id", client.id)
      .order("scheduled_at", { ascending: false });

    if (workoutsError) {
      console.error("Ошибка загрузки тренировок:", workoutsError);
      loadError = "Не удалось загрузить тренировки.";
    } else {
      workouts = workoutsData ?? [];

      if (workouts.length > 0) {
        const workoutIds = workouts.map((workout) => workout.id);

        const { data: exercisesData, error: exercisesError } = await supabase
          .from("workout_exercises")
          .select("id, workout_id, exercise_name, sets, reps, weight, position")
          .in("workout_id", workoutIds)
          .order("position", { ascending: true });

        if (exercisesError) {
          console.error("Ошибка загрузки упражнений:", exercisesError);
          loadError = "Не удалось загрузить упражнения.";
        } else {
          exercises = exercisesData ?? [];
        }

        const { data: logsData, error: logsError } = await supabase
          .from("workout_logs")
          .select("id, workout_id")
          .eq("client_id", client.id)
          .in("workout_id", workoutIds)
          .order("completed_at", { ascending: false });

        if (logsError) {
          console.error("Ошибка загрузки записей тренировок:", logsError);
          loadError = "Не удалось загрузить отметки подходов.";
        } else {
          workoutLogs = logsData ?? [];

          if (workoutLogs.length > 0) {
            const logIds = workoutLogs.map((log) => log.id);

            const { data: setLogsData, error: setLogsError } = await supabase
              .from("workout_set_logs")
              .select(
                "workout_log_id, workout_exercise_id, set_number, reps_completed, weight_used",
              )
              .in("workout_log_id", logIds);

            if (setLogsError) {
              console.error(
                "Ошибка загрузки выполненных подходов:",
                setLogsError,
              );
              loadError = "Не удалось загрузить отметки подходов.";
            } else {
              setLogs = setLogsData ?? [];
            }
          }
        }
      }
    }
  }

  const clientName = client?.full_name || profile.full_name || "Ученик";

  return (
    <main className="min-h-screen bg-[#0b1020] px-4 py-8 text-white sm:px-6 lg:px-10">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-[0.2em] text-violet-400">
              <span className="h-2 w-2 rounded-full bg-violet-400" />
              EA FORM · MY SPACE
            </div>

            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Привет, {clientName}!
            </h1>

            <p className="mt-2 text-sm text-slate-400">
              Здесь находятся твои тренировки и программа занятий.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3 rounded-2xl border border-white/[0.07] bg-[#11172b] px-4 py-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
                <UserRound size={20} />
              </div>

              <div>
                <span className="block text-xs text-slate-500">
                  Личный кабинет
                </span>
                <strong className="text-sm">Ученик</strong>
              </div>
            </div>

            <LogoutButton />
          </div>
        </header>

        <section className="mb-8 grid gap-4 sm:grid-cols-2">
          <article className="rounded-2xl border border-white/[0.07] bg-[#11172b] p-5">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
              <Dumbbell size={21} />
            </div>

            <span className="text-sm text-slate-400">Назначено тренировок</span>

            <strong className="mt-1 block text-3xl font-bold">
              {workouts.length}
            </strong>
          </article>

          <article className="rounded-2xl border border-white/[0.07] bg-[#11172b] p-5">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <CalendarDays size={21} />
            </div>

            <span className="text-sm text-slate-400">
              Упражнений в программе
            </span>

            <strong className="mt-1 block text-3xl font-bold">
              {exercises.length}
            </strong>
          </article>
        </section>

        <section>
          <div className="mb-5">
            <h2 className="text-xl font-bold">Мои тренировки</h2>
            <p className="mt-1 text-sm text-slate-400">
              Программы, которые назначил тебе тренер.
            </p>
          </div>

          {loadError && (
            <div className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {loadError}
            </div>
          )}

          {!client && (
            <div className="rounded-2xl border border-white/[0.07] bg-[#11172b] p-8 text-center">
              <UserRound className="mx-auto mb-3 text-slate-500" size={30} />
              <strong>Клиентский профиль не найден</strong>
              <p className="mt-2 text-sm text-slate-400">
                Обратись к тренеру, чтобы проверить привязку аккаунта.
              </p>
            </div>
          )}

          {client && !loadError && workouts.length === 0 && (
            <div className="rounded-2xl border border-white/[0.07] bg-[#11172b] p-10 text-center">
              <Dumbbell className="mx-auto mb-4 text-slate-500" size={32} />
              <strong>Тренировок пока нет</strong>
              <p className="mt-2 text-sm text-slate-400">
                Когда тренер назначит тебе тренировку, она появится здесь.
              </p>
            </div>
          )}

          <div className="space-y-4">
            {client &&
              workouts.map((workout) => {
                const workoutExercises = exercises.filter(
                  (exercise) => exercise.workout_id === workout.id,
                );

                const workoutLog = workoutLogs.find(
                  (log) => log.workout_id === workout.id,
                );

                const completedSets = setLogs
                  .filter((log) => log.workout_log_id === workoutLog?.id)
                  .map((log) => ({
                    workout_exercise_id: log.workout_exercise_id,
                    set_number: log.set_number,
                    reps_completed: log.reps_completed,
                    weight_used: log.weight_used,
                  }));

                return (
                  <article
                    key={workout.id}
                    className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#11172b]"
                  >
                    <div className="border-b border-white/[0.07] p-5">
                      <div className="flex items-start gap-3">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
                          <Dumbbell size={21} />
                        </div>

                        <div className="min-w-0 flex-1">
                          <h3 className="text-lg font-semibold">
                            {workout.title}
                          </h3>

                          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                            <CalendarDays size={14} />
                            {formatDate(workout.scheduled_at)}
                          </p>

                          {workout.description && (
                            <p className="mt-3 text-sm leading-relaxed text-slate-400">
                              {workout.description}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-5">
                      <div className="mb-3 flex items-center justify-between">
                        <h4 className="text-sm font-semibold">
                          Упражнения и подходы
                        </h4>

                        <span className="text-xs text-slate-500">
                          {workoutExercises.length}
                        </span>
                      </div>

                      <WorkoutExercises
                        workoutId={workout.id}
                        clientId={client.id}
                        initialWorkoutLogId={workoutLog?.id ?? null}
                        exercises={workoutExercises}
                        initialCompletedSets={completedSets}
                      />
                    </div>
                  </article>
                );
              })}
          </div>
        </section>

        <footer className="mt-12 border-t border-white/[0.07] pt-5 text-center text-xs tracking-wider text-slate-500">
          EA FORM © 2026 · YOUR FORM. YOUR RULES.
        </footer>
      </div>
    </main>
  );
}
