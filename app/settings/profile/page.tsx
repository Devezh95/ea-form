
"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Check,
  LoaderCircle,
  Save,
  UserRound,
  X,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import Sidebar from "../../components/Sidebar";

type TrainerProfile = {
  full_name: string;
  specialization: string;
  description: string;
  avatar_url: string | null;
};

export default function ProfileSettingsPage() {
  const router = useRouter();
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [profile, setProfile] = useState<TrainerProfile>({
    full_name: "",
    specialization: "",
    description: "",
    avatar_url: null,
  });

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<"success" | "error">(
    "success"
  );

  useEffect(() => {
    const loadProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data, error } = await supabase
        .from("profiles")
        .select("full_name, specialization, description, avatar_url, role")
        .eq("id", user.id)
        .single();

      if (error || !data) {
        setMessage("Не удалось загрузить профиль.");
        setMessageType("error");
        setLoading(false);
        return;
      }

      if (data.role === "client") {
        router.replace("/client");
        return;
      }

      if (data.role !== "trainer") {
        router.replace("/login");
        return;
      }

      setProfile({
        full_name: data.full_name ?? "",
        specialization: data.specialization ?? "",
        description: data.description ?? "",
        avatar_url: data.avatar_url ?? null,
      });

      setLoading(false);
    };

    loadProfile();
  }, [router, supabase]);

  const updateField = (
    field: keyof Omit<TrainerProfile, "avatar_url">,
    value: string
  ) => {
    setProfile((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const saveProfile = async () => {
    setMessage("");

    if (!profile.full_name.trim()) {
      setMessage("Укажи своё имя.");
      setMessageType("error");
      return;
    }

    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: profile.full_name.trim(),
        specialization: profile.specialization.trim(),
        description: profile.description.trim(),
      })
      .eq("id", user.id);

    setSaving(false);

   if (error) {
  console.error("Profile update error:", error);

  setMessage(
    `Ошибка сохранения: ${error.message}${
      error.code ? ` (${error.code})` : ""
    }`
  );

  setMessageType("error");
  return;
}

    setMessage("Изменения успешно сохранены.");
    setMessageType("success");
  };

  const uploadAvatar = async (file: File) => {
    setMessage("");

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setMessage("Поддерживаются только JPG, PNG и WEBP.");
      setMessageType("error");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setMessage("Размер фотографии не должен превышать 2 МБ.");
      setMessageType("error");
      return;
    }

    setUploading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setUploading(false);
      router.replace("/login");
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const filePath = `${user.id}/avatar.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(filePath, file, {
        upsert: true,
        contentType: file.type,
      });

    if (uploadError) {
      setUploading(false);
      setMessage("Не удалось загрузить фотографию.");
      setMessageType("error");
      return;
    }

    const { data } = supabase.storage
      .from("avatars")
      .getPublicUrl(filePath);

    const avatarUrl = `${data.publicUrl}?v=${Date.now()}`;

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", user.id);

    setUploading(false);

    if (updateError) {
      setMessage("Фотография загружена, но не удалось обновить профиль.");
      setMessageType("error");
      return;
    }

    setProfile((prev) => ({
      ...prev,
      avatar_url: avatarUrl,
    }));

    setMessage("Фотография профиля обновлена.");
    setMessageType("success");
  };

  const removeAvatar = async () => {
    setMessage("");

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const { error } = await supabase
      .from("profiles")
      .update({ avatar_url: null })
      .eq("id", user.id);

    if (error) {
      setMessage("Не удалось удалить фотографию.");
      setMessageType("error");
      return;
    }

    setProfile((prev) => ({
      ...prev,
      avatar_url: null,
    }));

    setMessage("Фотография удалена.");
    setMessageType("success");
  };

  const initials =
    profile.full_name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "Т";

  if (loading) {
    return (
      <main className="app-shell">
        <Sidebar />

        <section className="main-area">
          <div className="flex min-h-[60vh] items-center justify-center">
            <LoaderCircle className="h-7 w-7 animate-spin text-violet-400" />
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <Sidebar />

      <section className="main-area">
        <header className="topbar">
          <div className="topbar-title">
            <span className="topbar-label">EA FORM</span>
            <span className="topbar-current">Настройки профиля</span>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1100px] px-5 py-8 md:px-8 lg:py-10">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="eyebrow mb-3">НАСТРОЙКИ</div>

              <h1 className="text-2xl font-semibold tracking-tight text-white md:text-3xl">
                Личный профиль
              </h1>

              <p className="mt-2 text-sm text-white/45">
                Информация, которую будут видеть твои клиенты.
              </p>
            </div>

            <button
              type="button"
              onClick={() => router.back()}
              className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-sm font-medium text-white/65 transition hover:border-white/15 hover:bg-white/[0.06] hover:text-white"
            >
              <ArrowLeft size={16} />
              Назад
            </button>
          </div>

          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
            {/* Avatar */}
            <div className="rounded-2xl border border-white/[0.07] bg-[#171522] p-6">
              <div className="mb-5">
                <h2 className="text-base font-semibold text-white">
                  Фотография
                </h2>
                <p className="mt-1 text-sm text-white/40">
                  Твой аватар в EA FORM
                </p>
              </div>

              <div className="flex flex-col items-center">
                <div className="relative mb-5">
                  <div className="flex h-36 w-36 items-center justify-center overflow-hidden rounded-full border-4 border-white/[0.07] bg-gradient-to-br from-violet-500/30 to-indigo-500/10 text-3xl font-semibold text-white shadow-xl shadow-violet-950/20">
                    {profile.avatar_url ? (
                      <img
                        src={profile.avatar_url}
                        alt="Фото профиля"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      initials
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="absolute bottom-1 right-1 flex h-10 w-10 items-center justify-center rounded-full border-4 border-[#171522] bg-violet-500 text-white shadow-lg transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
                    aria-label="Загрузить фотографию"
                  >
                    {uploading ? (
                      <LoaderCircle size={17} className="animate-spin" />
                    ) : (
                      <Camera size={17} />
                    )}
                  </button>
                </div>

                <div className="text-center">
                  <p className="font-medium text-white">
                    {profile.full_name || "Твой профиль"}
                  </p>

                  <p className="mt-1 text-xs text-white/40">
                    {profile.specialization || "Тренер"}
                  </p>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];

                    if (file) {
                      uploadAvatar(file);
                    }

                    event.target.value = "";
                  }}
                />

                <div className="mt-6 flex w-full flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Camera size={16} />
                    {uploading ? "Загрузка..." : "Загрузить фото"}
                  </button>

                  {profile.avatar_url && (
                    <button
                      type="button"
                      onClick={removeAvatar}
                      disabled={uploading}
                      className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/[0.08] px-4 py-3 text-sm font-medium text-white/50 transition hover:border-red-400/20 hover:bg-red-400/[0.05] hover:text-red-300 disabled:opacity-50"
                    >
                      <X size={16} />
                      Удалить фотографию
                    </button>
                  )}
                </div>

                <p className="mt-4 text-center text-xs leading-relaxed text-white/30">
                  JPG, PNG или WEBP. Максимальный размер — 2 МБ.
                </p>
              </div>
            </div>

            {/* Profile form */}
            <div className="rounded-2xl border border-white/[0.07] bg-[#171522] p-6 md:p-7">
              <div className="mb-7">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10 text-violet-300">
                  <UserRound size={19} />
                </div>

                <h2 className="text-base font-semibold text-white">
                  Основная информация
                </h2>

                <p className="mt-1 text-sm text-white/40">
                  Расскажи клиентам немного о себе.
                </p>
              </div>

              <div className="space-y-6">
                <div>
                  <label
                    htmlFor="full_name"
                    className="mb-2 block text-sm font-medium text-white/75"
                  >
                    Имя и фамилия
                    <span className="ml-1 text-violet-400">*</span>
                  </label>

                  <input
                    id="full_name"
                    type="text"
                    value={profile.full_name}
                    onChange={(event) =>
                      updateField("full_name", event.target.value)
                    }
                    placeholder="Например, Алексей Ежель"
                    maxLength={80}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#100f18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
                  />
                </div>

                <div>
                  <label
                    htmlFor="specialization"
                    className="mb-2 block text-sm font-medium text-white/75"
                  >
                    Специализация
                  </label>

                  <input
                    id="specialization"
                    type="text"
                    value={profile.specialization}
                    onChange={(event) =>
                      updateField("specialization", event.target.value)
                    }
                    placeholder="Например, Силовой тренинг, похудение"
                    maxLength={120}
                    className="w-full rounded-xl border border-white/[0.08] bg-[#100f18] px-4 py-3 text-sm text-white outline-none transition placeholder:text-white/25 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <label
                      htmlFor="description"
                      className="block text-sm font-medium text-white/75"
                    >
                      О себе
                    </label>

                    <span className="text-xs text-white/30">
                      {profile.description.length}/500
                    </span>
                  </div>

                  <textarea
                    id="description"
                    value={profile.description}
                    onChange={(event) =>
                      updateField("description", event.target.value)
                    }
                    placeholder="Расскажи о своём опыте, подходе к тренировкам и достижениях..."
                    maxLength={500}
                    rows={6}
                    className="w-full resize-y rounded-xl border border-white/[0.08] bg-[#100f18] px-4 py-3 text-sm leading-relaxed text-white outline-none transition placeholder:text-white/25 focus:border-violet-400/50 focus:ring-2 focus:ring-violet-500/10"
                  />
                </div>
              </div>

              {message && (
                <div
                  className={`mt-6 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
                    messageType === "success"
                      ? "border-emerald-400/15 bg-emerald-400/[0.06] text-emerald-300"
                      : "border-red-400/15 bg-red-400/[0.06] text-red-300"
                  }`}
                >
                  {messageType === "success" ? (
                    <Check size={17} className="mt-0.5 shrink-0" />
                  ) : (
                    <X size={17} className="mt-0.5 shrink-0" />
                  )}
                  {message}
                </div>
              )}

              <div className="mt-7 flex justify-end border-t border-white/[0.06] pt-6">
                <button
                  type="button"
                  onClick={saveProfile}
                  disabled={saving || uploading}
                  className="flex min-w-[170px] items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-violet-950/20 transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle size={17} className="animate-spin" />
                  ) : (
                    <Save size={17} />
                  )}
                  {saving ? "Сохранение..." : "Сохранить изменения"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
