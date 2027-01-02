export const instant = false;

import Link from "next/link";
import ClientProgressAnalytics from "./ClientProgressAnalytics";
import {
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  Clock3,
  Dumbbell,
  Mail,
  Phone,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ClientEditForm from "./ClientEditForm";
import ClientDeleteButton from "./ClientDeleteButton";

export default async function ClientProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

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

  const { data: client, error } = await supabase
    .from("clients")
    .select("id, full_name, email, phone, goal, status, created_at")
    .eq("id", id)
    .eq("trainer_id", user.id)
    .single();

  if (error || !client) {
    notFound();
  }

  // Загружаем историю тренировок клиента.
  const { data: workoutLogs } = await supabase
    .from("workout_logs")
    .select("id, workout_id, completed_at")
    .eq("client_id", client.id)
    .order("completed_at", { ascending: false });

  const workoutLogIds = (workoutLogs ?? []).map((log) => log.id);
  const workoutIds = [
    ...new Set((workoutLogs ?? []).map((log) => log.workout_id)),
  ];

  const { data: workouts } = workoutIds.length
    ? await supabase.from("workouts").select("id, title").in("id", workoutIds)
    : { data: [] };

  const { data: exercises } = workoutIds.length
    ? await supabase
        .from("workout_exercises")
        .select("id, workout_id, exercise_name, sets, reps, weight")
        .in("workout_id", workoutIds)
    : { data: [] };

  const { data: setLogs } = workoutLogIds.length
    ? await supabase
        .from("workout_set_logs")
        .select(
          "workout_log_id, workout_exercise_id, set_number, reps_completed, weight_used",
        )
        .in("workout_log_id", workoutLogIds)
    : { data: [] };

  const workoutHistory = (workoutLogs ?? []).map((log) => {
    const workout = (workouts ?? []).find((item) => item.id === log.workout_id);

    const workoutExercises = (exercises ?? []).filter(
      (exercise) => exercise.workout_id === log.workout_id,
    );

    const totalSets = workoutExercises.reduce(
      (total, exercise) => total + (exercise.sets ?? 0),
      0,
    );

    const completedSets = (setLogs ?? []).filter(
      (set) => set.workout_log_id === log.id,
    ).length;

    return {
      id: log.id,
      title: workout?.title ?? "Тренировка",
      completedAt: log.completed_at,
      totalSets,
      completedSets,
    };
  });
  const analyticsSessions = (workoutLogs ?? []).map((log) => ({
    id: log.id,
    completedAt: log.completed_at,
    exercises: (exercises ?? [])
      .filter((exercise) => exercise.workout_id === log.workout_id)
      .map((exercise) => ({
        id: exercise.id,
        name: exercise.exercise_name,
        sets: (setLogs ?? [])
          .filter(
            (set) =>
              set.workout_log_id === log.id &&
              set.workout_exercise_id === exercise.id,
          )
          .map((set) => ({
            setNumber: set.set_number,
            reps: set.reps_completed ?? 0,
            weight: set.weight_used,
          })),
      })),
  }));

  const totalPlannedSets = workoutHistory.reduce(
    (total, workout) => total + workout.totalSets,
    0,
  );

  const totalCompletedSets = workoutHistory.reduce(
    (total, workout) => total + workout.completedSets,
    0,
  );

  const progress = totalPlannedSets
    ? Math.round((totalCompletedSets / totalPlannedSets) * 100)
    : 0;

  const latestWorkout = workoutHistory[0];

  const latestWorkoutDate = latestWorkout?.completedAt
    ? new Date(latestWorkout.completedAt).toLocaleDateString("ru-RU", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "—";

  const initials = client.full_name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part: string) => part[0])
    .join("")
    .toUpperCase();

  const status =
    client.status === "pause"
      ? "Пауза"
      : client.status === "completed"
        ? "Завершён"
        : "Активен";

  const startDate = new Date(client.created_at).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <main className="profile-page">
      <Link href="/clients" className="profile-back">
        <ArrowLeft size={17} />
        Все клиенты
      </Link>

      <header className="profile-header">
        <div className="profile-person">
          <div className="profile-avatar">{initials}</div>
          <div>
            <div className="eyebrow">
              <span className="status-dot" /> CLIENT PROFILE
            </div>
            <h1>{client.full_name}</h1>
            <div className="profile-subtitle">
              <span>{client.goal || "Программа не назначена"}</span>
              <span
                className={`client-status ${
                  status === "Активен"
                    ? "status-active"
                    : status === "Пауза"
                      ? "status-pause"
                      : "status-ended"
                }`}
              >
                <span />
                {status}
              </span>
            </div>
          </div>
        </div>

        <div className="profile-header-actions">
          <ClientEditForm
            clientId={client.id}
            initialName={client.full_name}
            initialEmail={client.email ?? ""}
            initialPhone={client.phone ?? ""}
            initialGoal={client.goal ?? ""}
            initialStatus={client.status}
          />

          <ClientDeleteButton
            clientId={client.id}
            clientName={client.full_name}
          />
        </div>
      </header>

      <section className="profile-contact-grid">
        <article className="profile-contact-card">
          <Mail size={17} />
          <div>
            <span>Email</span>
            <strong>{client.email || "Не указан"}</strong>
          </div>
        </article>

        <article className="profile-contact-card">
          <Phone size={17} />
          <div>
            <span>Телефон</span>
            <strong>{client.phone || "Не указан"}</strong>
          </div>
        </article>

        <article className="profile-contact-card">
          <CalendarDays size={17} />
          <div>
            <span>С нами с</span>
            <strong>{startDate}</strong>
          </div>
        </article>
      </section>

      <section className="profile-stats">
        <article className="profile-stat-card">
          <div className="profile-stat-heading">
            <Dumbbell size={17} /> Занятия
          </div>
          <strong>{workoutHistory.length}</strong>
          <div className="profile-progress">
            <div style={{ width: `${progress}%` }} />
          </div>
          <span>
            Выполнено {totalCompletedSets} из {totalPlannedSets} подходов
          </span>
        </article>

        <article className="profile-stat-card">
          <div className="profile-stat-heading">
            <Wallet size={17} /> Оплата
          </div>
          <strong className="profile-payment">Не указана</strong>
          <span>Данные об оплате пока не добавлены</span>
        </article>

        <article className="profile-stat-card">
          <div className="profile-stat-heading">
            <Clock3 size={17} /> Последняя тренировка
          </div>
          <strong className="profile-date">{latestWorkoutDate}</strong>
          <span>
            {latestWorkout
              ? latestWorkout.title
              : "История тренировок пока пуста"}
          </span>
        </article>

        <article className="profile-stat-card">
          <div className="profile-stat-heading">
            <TrendingUp size={17} /> Вес
          </div>
          <strong>—</strong>
          <span>Измерения пока не добавлены</span>
        </article>
      </section>
      <ClientProgressAnalytics sessions={analyticsSessions} />
      <div className="profile-content-grid">
        <section className="profile-panel">
          <div className="profile-panel-heading">
            <div>
              <h2>История тренировок</h2>
              <p>Последние занятия клиента</p>
            </div>
          </div>

          <div className="workout-list">
            {workoutHistory.length === 0 ? (
              <div className="clients-empty">
                <Dumbbell size={30} />
                <strong>Тренировок пока нет</strong>
                <span>
                  Когда клиент начнёт выполнять назначенные тренировки, история
                  появится здесь.
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {workoutHistory.map((workout) => {
                  const percentage = workout.totalSets
                    ? Math.round(
                        (workout.completedSets / workout.totalSets) * 100,
                      )
                    : 0;

                  const date = workout.completedAt
                    ? new Date(workout.completedAt).toLocaleString("ru-RU", {
                        day: "numeric",
                        month: "long",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "Дата не указана";

                  return (
                    <Link
                      key={workout.id}
                      href={`/clients/${client.id}/workouts/${workout.id}`}
                      className="block rounded-xl border border-white/10 bg-white/[0.02] p-4 transition hover:border-violet-500/40 hover:bg-white/[0.04]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <strong className="text-sm font-semibold text-white">
                            {workout.title}
                          </strong>
                          <p className="mt-1 text-xs text-white/45">{date}</p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-white/70">
                            {percentage}%
                          </span>
                          <ArrowUpRight size={16} className="text-white/40" />
                        </div>
                      </div>

                      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-violet-500 transition-all"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>

                      <p className="mt-2 text-xs text-white/50">
                        Выполнено {workout.completedSets} из {workout.totalSets}{" "}
                        подходов
                      </p>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="profile-panel">
          <div className="profile-panel-heading">
            <div>
              <h2>Информация о клиенте</h2>
              <p>Цели и параметры</p>
            </div>
          </div>

          <div className="client-details">
            <div>
              <span>Цель тренировок</span>
              <strong>{client.goal || "Не указана"}</strong>
            </div>
            <div>
              <span>Рост</span>
              <strong>Не указан</strong>
            </div>
            <div>
              <span>Текущий вес</span>
              <strong>Не указан</strong>
            </div>
            <div>
              <span>Программа</span>
              <strong>{client.goal || "Не назначена"}</strong>
            </div>
          </div>

          <div className="profile-note">
            <span>EA FORM</span>
            <p>Последовательность сегодня — результат завтра.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
