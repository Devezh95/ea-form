
"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  Dumbbell,
  CalendarDays,
  Clock3,
  X,
  UserRound,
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
            (clientsResult.error?.message ||
              workoutsResult.error?.message)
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
        scheduled_at: scheduledAt
          ? new Date(scheduledAt).toISOString()
          : null,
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
    return clients.find((client) => client.id === id)?.full_name ||
      "Клиент не указан";
  }

  return (
    <main className="clients-page">
      <header className="clients-header">
        <div>
          <div className="eyebrow">
            <span className="status-dot" /> TRAINING MANAGEMENT
          </div>
          <h1>Тренировки</h1>
          <p>
            Создавайте занятия, планируйте расписание и работайте
            с программами клиентов.
          </p>
        </div>

        <button
          className="primary-button"
          onClick={() => {
            setError("");
            setShowModal(true);
          }}
        >
          <Plus size={18} />
          Создать тренировку
        </button>
      </header>

      <section className="client-stats">
        <article className="client-stat-card">
          <div className="client-stat-icon violet">
            <Dumbbell size={21} />
          </div>
          <span>Всего тренировок</span>
          <strong>{workouts.length}</strong>
          <small>В вашей базе</small>
        </article>

        <article className="client-stat-card">
          <div className="client-stat-icon green">
            <UserRound size={21} />
          </div>
          <span>Клиентов</span>
          <strong>{clients.length}</strong>
          <small>В вашей базе</small>
        </article>
      </section>

      <section className="clients-table-panel">
        <div className="clients-toolbar">
          <div>
            <h2>Список тренировок</h2>
            <p>Все запланированные и созданные занятия</p>
          </div>
        </div>

        <div className="workout-list">
          {loading && (
            <div className="clients-empty">
              Загружаем тренировки...
            </div>
          )}

          {error && !showModal && (
            <div className="clients-empty">
              <strong>{error}</strong>
            </div>
          )}

          {!loading && !error && workouts.length === 0 && (
            <div className="clients-empty">
              <Dumbbell size={30} />
              <strong>Тренировок пока нет</strong>
              <span>
                Создайте первую тренировку для своего клиента.
              </span>
            </div>
          )}

          {!loading &&
            workouts.map((workout) => (
              <article className="profile-contact-card" key={workout.id}>
                <Dumbbell size={20} />

                <div>
                  <strong>{workout.title}</strong>
                  <span>{getClientName(workout.client_id)}</span>

                  {workout.description && (
                    <span>{workout.description}</span>
                  )}

                  <span>
                    <CalendarDays
                      size={14}
                      style={{
                        display: "inline",
                        verticalAlign: "middle",
                      }}
                    />{" "}
                    {formatDate(workout.scheduled_at)}
                  </span>
                </div>
              </article>
            ))}
        </div>
      </section>

      {showModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowModal(false)}
        >
          <div
            className="add-client-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <div>
                <div className="panel-overline">NEW WORKOUT</div>
                <h2>Новая тренировка</h2>
                <p>Создайте занятие для своего клиента.</p>
              </div>

              <button
                className="modal-close"
                onClick={() => setShowModal(false)}
                aria-label="Закрыть"
              >
                <X size={19} />
              </button>
            </div>

            <label className="modal-field">
              <span>Название тренировки</span>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Например, Силовая тренировка"
              />
            </label>

            <label className="modal-field">
              <span>Клиент</span>
              <select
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

            <label className="modal-field">
              <span>Дата и время</span>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(event) => setScheduledAt(event.target.value)}
              />
            </label>

            <label className="modal-field">
              <span>Описание</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Описание тренировки..."
                rows={3}
              />
            </label>

            {error && (
              <div className="clients-empty">
                <strong>{error}</strong>
              </div>
            )}

            <div className="modal-actions">
              <button
                className="modal-cancel"
                onClick={() => setShowModal(false)}
              >
                Отмена
              </button>

              <button
                className="primary-button"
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
    </main>
  );
}
