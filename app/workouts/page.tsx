"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Dumbbell,
  CalendarDays,
  X,
  UserRound,
  Eye,
  LoaderCircle,
  Check,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Client = {
  id: string;
  full_name: string;
};

type Workout = {
  id: string;
  title: string;
  description: string | null;
  scheduled_at: string | null;
  client_id: string | null;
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

const inputClass =
  "w-full rounded-xl border border-white/10 bg-[#0d1427] px-3 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-violet-500 focus:ring-2 focus:ring-violet-500/20";

const labelClass = "mb-2 block text-xs font-semibold text-slate-300";

const primaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-50";

const secondaryButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium text-slate-300 transition hover:border-white/20 hover:bg-white/10 hover:text-white";

export default function WorkoutsPage() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [clientId, setClientId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [saving, setSaving] = useState(false);

  const [selectedWorkout, setSelectedWorkout] = useState<Workout | null>(null);
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [exercisesLoading, setExercisesLoading] = useState(false);
  const [completedSets, setCompletedSets] = useState<Set<string>>(new Set());
  const [progressError, setProgressError] = useState("");
  const [workoutLogId, setWorkoutLogId] = useState<string | null>(null);
  const [loadingSets, setLoadingSets] = useState<Set<string>>(new Set());

  const [exerciseName, setExerciseName] = useState("");
  const [exerciseSets, setExerciseSets] = useState("3");
  const [exerciseReps, setExerciseReps] = useState("12");
  const [exerciseWeight, setExerciseWeight] = useState("");
  const [savingExercise, setSavingExercise] = useState(false);
  const [exerciseError, setExerciseError] = useState("");

  useEffect(() => {
    async function loadData() {
      const supabase = createClient();

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("Не удалось определить пользователя.");
        setLoading(false);
        return;
      }

      const [clientsResult, workoutsResult] = await Promise.all([
        supabase
          .from("clients")
          .select("id, full_name")
          .eq("trainer_id", user.id)
          .order("full_name"),

        supabase
          .from("workouts")
          .select("id, title, description, scheduled_at, client_id")
          .eq("trainer_id", user.id)
          .order("scheduled_at", { ascending: false }),
      ]);

      if (clientsResult.error || workoutsResult.error) {
        setError(
          "Не удалось загрузить данные: " +
            (clientsResult.error?.message || workoutsResult.error?.message),
        );
        setLoading(false);
        return;
      }

      setClients(clientsResult.data ?? []);
      setWorkouts(workoutsResult.data ?? []);
      setLoading(false);
    }

    loadData();
  }, []);

  async function addWorkout() {
    if (!title.trim()) {
      setError("Введите название тренировки.");
      return;
    }

    if (!clientId) {
      setError("Выберите клиента.");
      return;
    }

    setSaving(true);
    setError("");

    const supabase = createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      setError("Не удалось определить пользователя.");
      setSaving(false);
      return;
    }

    const { data, error: insertError } = await supabase
      .from("workouts")
      .insert({
        trainer_id: user.id,
        client_id: clientId,
        title: title.trim(),
        description: description.trim() || null,
        scheduled_at: scheduledAt ? new Date(scheduledAt).toISOString() : null,
      })
      .select("id, title, description, scheduled_at, client_id")
      .single();

    if (insertError) {
      setError("Не удалось создать тренировку: " + insertError.message);
      setSaving(false);
      return;
    }

    setWorkouts((previous) => [data, ...previous]);
    setTitle("");
    setDescription("");
    setClientId("");
    setScheduledAt("");
    setShowModal(false);
    setSaving(false);
  }

  async function openWorkout(workout: Workout) {
    setSelectedWorkout(workout);
    setExercises([]);
    setCompletedSets(new Set());
    setWorkoutLogId(null);
    setLoadingSets(new Set());
    setExercisesLoading(true);
    setError("");
    setExerciseError("");
    setProgressError("");

    const supabase = createClient();

    // Загружаем упражнения
    const { data: exercisesData, error: exercisesFetchError } = await supabase
      .from("workout_exercises")
      .select("id, workout_id, exercise_name, sets, reps, weight, position")
      .eq("workout_id", workout.id)
      .order("position", { ascending: true });

    if (exercisesFetchError) {
      setError(
        "Не удалось загрузить упражнения: " + exercisesFetchError.message,
      );
      setExercisesLoading(false);
      return;
    }

    setExercises(exercisesData ?? []);

    // Если у тренировки нет назначенного клиента,
    // показывать отметки пока нечего
    if (!workout.client_id) {
      setExercisesLoading(false);
      return;
    }

    // Получаем последнюю запись о выполнении этой тренировки
    const { data: workoutLog, error: logsError } = await supabase
      .from("workout_logs")
      .select("id")
      .eq("workout_id", workout.id)
      .eq("client_id", workout.client_id)
      .order("completed_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (logsError) {
      console.error("Ошибка загрузки workout_logs:", logsError);
      setProgressError("Не удалось загрузить отметки подходов.");
      setExercisesLoading(false);
      return;
    }

    setWorkoutLogId(workoutLog?.id ?? null);

    if (workoutLog) {
      const { data: setLogs, error: setLogsError } = await supabase
        .from("workout_set_logs")
        .select("workout_exercise_id, set_number")
        .eq("workout_log_id", workoutLog.id);

      if (setLogsError) {
        console.error("Ошибка загрузки workout_set_logs:", setLogsError);
        setProgressError("Не удалось загрузить отметки подходов.");
        setExercisesLoading(false);
        return;
      }

      setCompletedSets(
        new Set(
          (setLogs ?? []).map(
            (log) => `${log.workout_exercise_id}:${log.set_number}`,
          ),
        ),
      );
    }

    setExercisesLoading(false);
  }

  async function toggleSet(exercise: WorkoutExercise, setNumber: number) {
    if (!selectedWorkout?.client_id) return;

    const key = `${exercise.id}:${setNumber}`;

    if (loadingSets.has(key)) return;

    setLoadingSets((previous) => new Set(previous).add(key));
    setProgressError("");

    const supabase = createClient();
    const isCompleted = completedSets.has(key);

    try {
      let activeLogId = workoutLogId;

      if (!activeLogId && !isCompleted) {
        const { data, error: logError } = await supabase
          .from("workout_logs")
          .insert({
            workout_id: selectedWorkout.id,
            client_id: selectedWorkout.client_id,
          })
          .select("id")
          .single();

        if (logError) throw logError;

        activeLogId = data.id;
        setWorkoutLogId(data.id);
      }

      if (!activeLogId) {
        throw new Error("Не найдена запись тренировки.");
      }

      if (isCompleted) {
        const { error: deleteError } = await supabase
          .from("workout_set_logs")
          .delete()
          .eq("workout_log_id", activeLogId)
          .eq("workout_exercise_id", exercise.id)
          .eq("set_number", setNumber);

        if (deleteError) throw deleteError;

        setCompletedSets((previous) => {
          const next = new Set(previous);
          next.delete(key);
          return next;
        });
      } else {
        const { error: insertError } = await supabase
          .from("workout_set_logs")
          .insert({
            workout_log_id: activeLogId,
            workout_exercise_id: exercise.id,
            set_number: setNumber,
            reps_completed: exercise.reps ?? 0,
            weight_used: exercise.weight,
          });

        if (insertError) throw insertError;

        setCompletedSets((previous) => new Set(previous).add(key));
      }
    } catch (err) {
      console.error("Ошибка изменения отметки подхода:", err);
      setProgressError("Не удалось изменить отметку. Попробуй ещё раз.");
    } finally {
      setLoadingSets((previous) => {
        const next = new Set(previous);
        next.delete(key);
        return next;
      });
    }
  }

  async function addExercise() {
    if (!selectedWorkout) return;

    const trimmedName = exerciseName.trim();
    const sets = Number(exerciseSets);
    const reps = Number(exerciseReps);
    const weight = exerciseWeight.trim() === "" ? null : Number(exerciseWeight);

    if (!trimmedName) {
      setExerciseError("Введите название упражнения.");
      return;
    }

    if (!Number.isInteger(sets) || sets <= 0) {
      setExerciseError(
        "Количество подходов должно быть целым числом больше 0.",
      );
      return;
    }

    if (!Number.isInteger(reps) || reps <= 0) {
      setExerciseError(
        "Количество повторений должно быть целым числом больше 0.",
      );
      return;
    }

    if (weight !== null && (!Number.isFinite(weight) || weight < 0)) {
      setExerciseError("Вес должен быть числом не меньше 0.");
      return;
    }

    setSavingExercise(true);
    setExerciseError("");

    const supabase = createClient();

    const nextPosition =
      exercises.length > 0
        ? Math.max(...exercises.map((item) => item.position)) + 1
        : 0;

    const { data, error: insertError } = await supabase
      .from("workout_exercises")
      .insert({
        workout_id: selectedWorkout.id,
        exercise_name: trimmedName,
        sets,
        reps,
        weight,
        position: nextPosition,
      })
      .select("id, workout_id, exercise_name, sets, reps, weight, position")
      .single();

    if (insertError) {
      setExerciseError(
        "Не удалось добавить упражнение: " + insertError.message,
      );
      setSavingExercise(false);
      return;
    }

    setExercises((previous) => [...previous, data]);

    setExerciseName("");
    setExerciseSets("3");
    setExerciseReps("12");
    setExerciseWeight("");

    setSavingExercise(false);
  }

  function closeWorkout() {
    setSelectedWorkout(null);
    setExercises([]);
    setError("");
    setExerciseError("");
    setExerciseName("");
    setExerciseSets("3");
    setExerciseReps("12");
    setExerciseWeight("");
    setCompletedSets(new Set());
    setWorkoutLogId(null);
    setLoadingSets(new Set());
    setProgressError("");
  }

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

  function getClientName(id: string | null) {
    return (
      clients.find((client) => client.id === id)?.full_name ||
      "Клиент не указан"
    );
  }

  return (
    <main className="min-h-full w-full px-4 py-6 text-white sm:px-6 lg:px-8">
      <header className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div>
          <div className="mb-2 flex items-center gap-2 text-[10px] font-bold tracking-[0.2em] text-violet-400">
            <span className="h-2 w-2 rounded-full bg-violet-400" />
            TRAINING MANAGEMENT
          </div>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            Тренировки
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">
            Создавайте занятия, планируйте расписание и работайте с программами
            клиентов.
          </p>
        </div>

        <button
          className={primaryButtonClass}
          onClick={() => {
            setError("");
            setShowModal(true);
          }}
        >
          <Plus size={18} />
          Создать тренировку
        </button>
      </header>

      <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <article className="rounded-2xl border border-white/[0.07] bg-[#11172b] p-5">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
            <Dumbbell size={21} />
          </div>

          <span className="text-sm text-slate-400">Всего тренировок</span>

          <strong className="mt-1 block text-3xl font-bold">
            {workouts.length}
          </strong>

          <small className="mt-1 block text-xs text-slate-500">
            В вашей базе
          </small>
        </article>

        <article className="rounded-2xl border border-white/[0.07] bg-[#11172b] p-5">
          <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
            <UserRound size={21} />
          </div>

          <span className="text-sm text-slate-400">Клиентов</span>

          <strong className="mt-1 block text-3xl font-bold">
            {clients.length}
          </strong>

          <small className="mt-1 block text-xs text-slate-500">
            В вашей базе
          </small>
        </article>
      </section>

      <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#11172b]">
        <div className="border-b border-white/[0.07] px-5 py-5 sm:px-6">
          <h2 className="text-lg font-semibold">Список тренировок</h2>
          <p className="mt-1 text-xs text-slate-400">
            Все запланированные и созданные занятия
          </p>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-slate-400">
              <LoaderCircle size={18} className="animate-spin" />
              Загружаем тренировки...
            </div>
          )}

          {error && !showModal && !selectedWorkout && (
            <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">
              {error}
            </div>
          )}

          {!loading && !error && workouts.length === 0 && (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-500/10 text-violet-400">
                <Dumbbell size={28} />
              </div>

              <strong className="text-sm font-semibold">
                Тренировок пока нет
              </strong>

              <span className="mt-2 text-xs text-slate-500">
                Создайте первую тренировку для своего клиента.
              </span>
            </div>
          )}

          {!loading &&
            workouts.map((workout) => (
              <article
                key={workout.id}
                className="flex flex-col gap-4 rounded-xl border border-white/[0.06] bg-[#151d33] p-4 transition hover:border-violet-500/30 sm:flex-row sm:items-center"
              >
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 text-violet-400">
                  <Dumbbell size={20} />
                </div>

                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-sm font-semibold text-white">
                    {workout.title}
                  </strong>

                  <span className="mt-1 block text-xs text-slate-400">
                    {getClientName(workout.client_id)}
                  </span>

                  {workout.description && (
                    <span className="mt-1 block text-xs text-slate-500">
                      {workout.description}
                    </span>
                  )}

                  <span className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
                    <CalendarDays size={14} />
                    {formatDate(workout.scheduled_at)}
                  </span>
                </div>

                <button
                  className={secondaryButtonClass}
                  onClick={() => openWorkout(workout)}
                >
                  <Eye size={16} />
                  Открыть
                </button>
              </article>
            ))}
        </div>
      </section>

      {/* Создание тренировки */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl border border-violet-500/20 bg-[#151b31] p-5 shadow-2xl shadow-black/40 sm:p-7"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <div className="mb-1 text-[10px] font-bold tracking-[0.2em] text-violet-400">
                  NEW WORKOUT
                </div>

                <h2 className="text-xl font-bold">Новая тренировка</h2>

                <p className="mt-1 text-xs text-slate-400">
                  Создайте занятие для своего клиента.
                </p>
              </div>

              <button
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition hover:bg-white/10 hover:text-white"
                onClick={() => setShowModal(false)}
                aria-label="Закрыть"
              >
                <X size={19} />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className={labelClass}>Название тренировки</span>

                <input
                  className={inputClass}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Например, Силовая тренировка"
                />
              </label>

              <label className="block">
                <span className={labelClass}>Клиент</span>

                <select
                  className={inputClass}
                  value={clientId}
                  onChange={(event) => setClientId(event.target.value)}
                >
                  <option value="">Выберите клиента</option>

                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>
                      {client.full_name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className={labelClass}>Дата и время</span>

                <input
                  className={inputClass}
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(event) => setScheduledAt(event.target.value)}
                />
              </label>

              <label className="block">
                <span className={labelClass}>Описание</span>

                <textarea
                  className={`${inputClass} resize-none`}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder="Описание тренировки..."
                  rows={2}
                />
              </label>
            </div>

            {error && (
              <div className="mt-3 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                {error}
              </div>
            )}

            <div className="mt-5 flex flex-col-reverse justify-end gap-2 sm:flex-row">
              <button
                className={secondaryButtonClass}
                onClick={() => setShowModal(false)}
              >
                Отмена
              </button>

              <button
                className={primaryButtonClass}
                onClick={addWorkout}
                disabled={saving || !title.trim() || !clientId}
              >
                <Plus size={17} />
                {saving ? "Сохранение..." : "Создать тренировку"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Просмотр тренировки */}
      {selectedWorkout && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={closeWorkout}
        >
          <div
            className="flex max-h-[calc(100dvh-32px)] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-violet-500/20 bg-[#151b31] p-4 shadow-2xl shadow-black/40 sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Заголовок */}
            <div className="mb-3 flex shrink-0 items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="mb-1 text-[10px] font-bold tracking-[0.2em] text-violet-400">
                  WORKOUT DETAILS
                </div>

                <h2 className="truncate text-xl font-bold">
                  {selectedWorkout.title}
                </h2>

                <p className="mt-1 text-xs text-slate-400">
                  {getClientName(selectedWorkout.client_id)}
                </p>
              </div>

              <button
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 text-slate-400 transition hover:bg-white/10 hover:text-white"
                onClick={closeWorkout}
                aria-label="Закрыть"
              >
                <X size={19} />
              </button>
            </div>

            {/* Информация о тренировке */}
            <div className="mb-3 shrink-0">
              {selectedWorkout.description && (
                <p className="mb-2 line-clamp-2 text-xs text-slate-400">
                  {selectedWorkout.description}
                </p>
              )}

              <div className="rounded-xl border border-white/[0.06] bg-[#0d1427] px-3 py-2">
                <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Дата тренировки
                </span>

                <strong className="text-xs font-medium text-slate-200">
                  {formatDate(selectedWorkout.scheduled_at)}
                </strong>
              </div>
            </div>

            {/* Список упражнений — прокручивается только этот блок */}
            <div className="mb-3 flex min-h-0 shrink-0 flex-col">
              <div className="mb-2 flex shrink-0 items-center justify-between">
                <span className="text-xs font-semibold text-slate-300">
                  Упражнения
                </span>

                <span className="text-xs text-slate-500">
                  {exercises.length}
                </span>
              </div>
              {progressError && (
                <p className="mb-2 text-xs text-red-400">{progressError}</p>
              )}

              {exercisesLoading && (
                <div className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.06] bg-[#0d1427] p-4 text-xs text-slate-400">
                  <LoaderCircle size={17} className="animate-spin" />
                  Загружаем упражнения...
                </div>
              )}

              {!exercisesLoading && error && (
                <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300">
                  {error}
                </div>
              )}

              {!exercisesLoading && !error && exercises.length === 0 && (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#0d1427] p-4 text-center">
                  <Dumbbell size={22} className="mx-auto mb-2 text-slate-500" />

                  <strong className="text-xs font-semibold text-slate-300">
                    Упражнений пока нет
                  </strong>

                  <p className="mt-1 text-[11px] text-slate-500">
                    Добавьте первое упражнение ниже.
                  </p>
                </div>
              )}

              {!exercisesLoading && exercises.length > 0 && (
                <div className="max-h-[min(11rem,25dvh)] space-y-2 overflow-y-auto overscroll-contain pr-1">
                  {exercises.map((exercise) => (
                    <div
                      key={exercise.id}
                      className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-[#0d1427] px-3 py-2"
                    >
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-500/10 text-violet-400">
                        <Dumbbell size={16} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <strong className="block truncate text-xs font-semibold text-white">
                          {exercise.exercise_name}
                        </strong>

                        <span className="mt-1 block text-[11px] text-slate-400">
                          {exercise.sets ?? "—"} подхода ·{" "}
                          {exercise.reps ?? "—"} повторений ·{" "}
                          {exercise.weight !== null
                            ? `${exercise.weight} кг`
                            : "без веса"}
                        </span>

                        {exercise.sets && exercise.sets > 0 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {Array.from(
                              { length: exercise.sets },
                              (_, index) => index + 1,
                            ).map((setNumber) => {
                              const completed = completedSets.has(
                                `${exercise.id}:${setNumber}`,
                              );

                              const isSaving = loadingSets.has(
                                `${exercise.id}:${setNumber}`,
                              );

                              return (
                                <button
                                  key={setNumber}
                                  type="button"
                                  onClick={() => toggleSet(exercise, setNumber)}
                                  disabled={
                                    isSaving ||
                                    exercisesLoading ||
                                    !selectedWorkout.client_id
                                  }
                                  title={
                                    completed
                                      ? "Снять отметку"
                                      : "Отметить выполнение"
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ${
                                    completed
                                      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400"
                                      : "border-white/10 bg-white/[0.03] text-slate-400 hover:border-emerald-500/30 hover:bg-emerald-500/10 hover:text-emerald-400"
                                  }`}
                                >
                                  {isSaving ? (
                                    <LoaderCircle
                                      size={13}
                                      className="animate-spin"
                                    />
                                  ) : completed ? (
                                    <Check size={13} />
                                  ) : (
                                    <span className="h-3 w-3 rounded-full border border-current" />
                                  )}
                                  Подход {setNumber}
                                  <span>
                                    {isSaving
                                      ? "Сохранение..."
                                      : completed
                                        ? "Выполнен"
                                        : "Отметить"}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Форма добавления — всегда остаётся видимой */}
            <div className="shrink-0 rounded-xl border border-white/[0.07] bg-[#11172b] p-3 sm:p-4">
              <span className="mb-2 block text-xs font-semibold text-slate-300">
                Добавить упражнение
              </span>

              <input
                className={inputClass}
                value={exerciseName}
                onChange={(event) => setExerciseName(event.target.value)}
                placeholder="Например, Жим лёжа"
              />

              <div className="mt-2 grid grid-cols-3 gap-2">
                <label className="min-w-0">
                  <span className={labelClass}>Подходы</span>

                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    step="1"
                    value={exerciseSets}
                    onChange={(event) => setExerciseSets(event.target.value)}
                  />
                </label>

                <label className="min-w-0">
                  <span className={labelClass}>Повторения</span>

                  <input
                    className={inputClass}
                    type="number"
                    min="1"
                    step="1"
                    value={exerciseReps}
                    onChange={(event) => setExerciseReps(event.target.value)}
                  />
                </label>

                <label className="min-w-0">
                  <span className={labelClass}>Вес, кг</span>

                  <input
                    className={inputClass}
                    type="number"
                    min="0"
                    step="0.5"
                    value={exerciseWeight}
                    onChange={(event) => setExerciseWeight(event.target.value)}
                    placeholder="40"
                  />
                </label>
              </div>

              {exerciseError && (
                <div className="mt-2 rounded-xl border border-red-500/20 bg-red-500/10 p-2 text-xs text-red-300">
                  {exerciseError}
                </div>
              )}

              <button
                className={`${primaryButtonClass} mt-3 w-full`}
                onClick={addExercise}
                disabled={savingExercise || exercisesLoading}
              >
                {savingExercise ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : (
                  <Plus size={17} />
                )}

                {savingExercise ? "Сохранение..." : "Добавить упражнение"}
              </button>
            </div>

            {/* Нижняя панель */}
            <div className="mt-3 flex shrink-0 justify-end border-t border-white/[0.06] pt-3">
              <button className={secondaryButtonClass} onClick={closeWorkout}>
                Закрыть
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
