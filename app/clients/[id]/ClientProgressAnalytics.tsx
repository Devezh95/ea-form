"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Dumbbell, TrendingUp } from "lucide-react";

export type ClientProgressSession = {
  id: string;
  completedAt: string | null;
  exercises: {
    id: string;
    name: string;
    sets: {
      setNumber: number;
      reps: number;
      weight: number | null;
    }[];
  }[];
};

type Props = {
  sessions: ClientProgressSession[];
};

type ChartValue = {
  date: string;
  value: number;
};

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });
}

function ProgressChart({
  title,
  unit,
  values,
}: {
  title: string;
  unit: string;
  values: ChartValue[];
}) {
  const sortedValues = [...values].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );

  const latest = sortedValues[sortedValues.length - 1];

  if (sortedValues.length === 0) {
    return (
      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-white/75">{title}</h3>
          <span className="text-xs text-white/35">{unit}</span>
        </div>
        <div className="flex h-36 items-center justify-center text-sm text-white/35">
          Нет данных по выполненным подходам
        </div>
      </div>
    );
  }

  if (sortedValues.length === 1) {
    return (
      <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-white/75">{title}</h3>
          <span className="text-xs text-white/35">{unit}</span>
        </div>

        <div className="mt-5 flex h-24 flex-col justify-center">
          <strong className="text-3xl font-semibold text-white tabular-nums">
            {latest.value}{" "}
            <span className="text-sm font-normal text-white/40">{unit}</span>
          </strong>
          <span className="mt-2 text-xs text-white/40">
            {formatDate(latest.date)}
          </span>
        </div>

        <p className="mt-3 border-t border-white/[0.06] pt-3 text-xs text-white/40">
          Для отображения динамики нужны результаты ещё хотя бы одной
          тренировки.
        </p>
      </div>
    );
  }

  const rawMin = Math.min(...sortedValues.map((item) => item.value));
  const rawMax = Math.max(...sortedValues.map((item) => item.value));
  const padding = (rawMax - rawMin || Math.max(rawMax, 1)) * 0.2;
  const min = Math.max(0, rawMin - padding);
  const max = rawMax + padding;
  const range = max - min || 1;

  const points = sortedValues.map((item, index) => ({
    ...item,
    x: 8 + (index / (sortedValues.length - 1)) * 84,
    y: 82 - ((item.value - min) / range) * 64,
  }));

  const line = points.map((point) => `${point.x},${point.y}`).join(" ");
  const area = `8,82 ${line} 92,82`;

  return (
    <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-white/75">{title}</h3>
        <span className="text-xs text-white/35">{unit}</span>
      </div>

      <div className="mt-4 flex items-center justify-between text-[11px] text-white/35">
        <span>
          {max.toFixed(1)} {unit}
        </span>
        <span>
          {min.toFixed(1)} {unit}
        </span>
      </div>

      <svg
        viewBox="0 0 100 100"
        className="mt-1 h-32 w-full overflow-visible"
        preserveAspectRatio="none"
      >
        {[18, 50, 82].map((y) => (
          <line
            key={y}
            x1="0"
            x2="100"
            y1={y}
            y2={y}
            stroke="rgba(255,255,255,0.08)"
            strokeDasharray="2 2"
          />
        ))}

        <polygon points={area} fill="rgba(139,92,246,0.10)" />

        <polyline
          points={line}
          fill="none"
          stroke="#8b5cf6"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {points.map((point, index) => (
          <circle
            key={`${point.date}-${index}`}
            cx={point.x}
            cy={point.y}
            r="2.5"
            fill="#a78bfa"
            stroke="#171322"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>

      <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-white/35">
        <span>{formatDate(sortedValues[0].date)}</span>
        <span>{formatDate(latest.date)}</span>
      </div>

      <div className="mt-3 border-t border-white/[0.06] pt-3 text-xs text-white/45">
        Последний результат:{" "}
        <strong className="font-semibold text-white">
          {latest.value} {unit}
        </strong>
      </div>
    </div>
  );
}

function getMonday(date: Date) {
  const monday = new Date(date);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  return monday;
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

export default function ClientProgressAnalytics({ sessions }: Props) {
  const exercises = useMemo(() => {
    const unique = new Map<string, string>();

    sessions.forEach((session) => {
      session.exercises.forEach((exercise) => {
        const name = exercise.name.trim();
        const key = name.toLocaleLowerCase("ru-RU");

        if (name && !unique.has(key)) {
          unique.set(key, name);
        }
      });
    });

    return Array.from(unique.entries()).map(([key, name]) => ({
      key,
      name,
    }));
  }, [sessions]);

  const [selectedExerciseKey, setSelectedExerciseKey] = useState("");

  const selectedExercise =
    exercises.find((exercise) => exercise.key === selectedExerciseKey) ??
    exercises[0];

  const exerciseProgress = useMemo(() => {
    if (!selectedExercise) return [];

    return sessions
      .filter((session) => session.completedAt)
      .map((session) => {
        const matchingExercises = session.exercises.filter(
          (exercise) =>
            exercise.name.trim().toLocaleLowerCase("ru-RU") ===
            selectedExercise.key,
        );

        if (matchingExercises.length === 0) return null;

        const completedSets = matchingExercises.flatMap(
          (exercise) => exercise.sets,
        );

        if (completedSets.length === 0) return null;

        const weights = completedSets
          .map((set) => set.weight)
          .filter((weight): weight is number => weight !== null);

        const totalReps = completedSets.reduce(
          (total, set) => total + (set.reps ?? 0),
          0,
        );

        return {
          date: session.completedAt!,
          weight: weights.length ? Math.max(...weights) : null,
          reps: totalReps,
        };
      })
      .filter(
        (
          item,
        ): item is {
          date: string;
          weight: number | null;
          reps: number;
        } => item !== null,
      )
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [sessions, selectedExercise]);

  const weeklyActivity = useMemo(() => {
    const currentMonday = getMonday(new Date());

    const weeks = Array.from({ length: 8 }, (_, index) => {
      const monday = new Date(currentMonday);
      monday.setDate(monday.getDate() - (7 - index) * 7);

      return {
        key: dateKey(monday),
        date: monday,
        count: 0,
      };
    });

    const weekMap = new Map(weeks.map((week) => [week.key, week]));

    sessions.forEach((session) => {
      if (!session.completedAt) return;

      const monday = getMonday(new Date(session.completedAt));
      const week = weekMap.get(dateKey(monday));

      if (week) {
        week.count += 1;
      }
    });

    return weeks;
  }, [sessions]);

  const maxWeeklyCount = Math.max(
    ...weeklyActivity.map((week) => week.count),
    1,
  );

  const weightValues = exerciseProgress
    .filter(
      (item): item is typeof item & { weight: number } => item.weight !== null,
    )
    .map((item) => ({
      date: item.date,
      value: item.weight,
    }));

  const repsValues = exerciseProgress.map((item) => ({
    date: item.date,
    value: item.reps,
  }));

  return (
    <section className="profile-panel">
      <div className="profile-panel-heading">
        <div>
          <h2>Аналитика прогресса</h2>
          <p>Динамика результатов и регулярность тренировок</p>
        </div>
        <TrendingUp size={19} className="text-violet-300" />
      </div>

      {exercises.length > 0 ? (
        <div className="mb-5">
          <label
            htmlFor="progress-exercise"
            className="mb-2 block text-xs text-white/45"
          >
            Упражнение
          </label>

          <select
            id="progress-exercise"
            value={selectedExercise?.key ?? ""}
            onChange={(event) => setSelectedExerciseKey(event.target.value)}
            className="w-full max-w-sm rounded-xl border border-white/10 bg-[#171322] px-3 py-2.5 text-sm text-white outline-none focus:border-violet-500/60"
          >
            {exercises.map((exercise) => (
              <option key={exercise.key} value={exercise.key}>
                {exercise.name}
              </option>
            ))}
          </select>
        </div>
      ) : (
        <div className="mb-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm text-white/40">
          Пока нет упражнений для анализа.
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        <ProgressChart title="Рабочий вес" unit="кг" values={weightValues} />

        <ProgressChart
          title="Объём повторений"
          unit="повторений"
          values={repsValues}
        />
      </div>

      <div className="mt-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
        <div className="mb-4 flex items-center gap-2">
          <CalendarDays size={16} className="text-violet-300" />
          <h3 className="text-sm font-medium text-white/75">
            Регулярность тренировок
          </h3>
          <span className="ml-auto text-xs text-white/35">
            Последние 8 календарных недель
          </span>
        </div>

        <div className="grid grid-cols-8 gap-2">
          {weeklyActivity.map((week) => (
            <div
              key={week.key}
              className="flex min-w-0 flex-col items-center gap-2"
            >
              <span className="text-xs tabular-nums text-white/55">
                {week.count}
              </span>

              <div className="flex h-20 w-full items-end rounded-md bg-white/[0.04] p-1">
                <div
                  className={`w-full rounded-sm ${
                    week.count > 0 ? "bg-violet-500" : "bg-white/[0.07]"
                  }`}
                  style={{
                    height: week.count
                      ? `${Math.max(8, (week.count / maxWeeklyCount) * 100)}%`
                      : "4px",
                  }}
                />
              </div>

              <span className="text-center text-[10px] leading-4 text-white/50">
                {week.date.toLocaleDateString("ru-RU", {
                  day: "numeric",
                })}
                {" – "}
                {(() => {
                  const endDate = new Date(week.date);
                  endDate.setDate(endDate.getDate() + 6);

                  return endDate.toLocaleDateString("ru-RU", {
                    day: "numeric",
                    month: "short",
                  });
                })()}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-3 text-xs text-white/35">
          Число над столбцом — количество тренировок за неделю.
        </p>
      </div>

      <div className="mt-3 flex items-start gap-2 text-xs leading-5 text-white/35">
        <Dumbbell size={14} className="mt-0.5 shrink-0" />
        Для каждого занятия учитываются максимальный фактический вес и сумма
        повторений по выполненным подходам. Упражнения сопоставляются по
        названию.
      </div>
    </section>
  );
}
