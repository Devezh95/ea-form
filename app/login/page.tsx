
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [inviteToken] = useState(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("invite") || "";
  });

  const [confirmationError] = useState(() => {
    if (typeof window === "undefined") return false;
    return (
      new URLSearchParams(window.location.search).get("error") ===
      "confirmation_failed"
    );
  });

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState(
    confirmationError
      ? "Не удалось подтвердить email. Попробуйте перейти по ссылке из письма ещё раз."
      : ""
  );
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setMessage("");
    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (inviteToken) {
        const response = await fetch("/api/invitations/accept", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token: inviteToken }),
        });

        const contentType = response.headers.get("content-type") || "";

        if (!contentType.includes("application/json")) {
          throw new Error(
            "Не удалось обработать приглашение. Попробуйте ещё раз."
          );
        }

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error || "Не удалось принять приглашение"
          );
        }
      }

      const userId = data.user.id;

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", userId)
        .single();

      if (profileError || !profile) {
        throw new Error("Не удалось определить роль аккаунта.");
      }

      if (profile.role === "trainer") {
        router.replace("/");
      } else if (profile.role === "client") {
        router.replace("/client");
      } else {
        throw new Error("У аккаунта не определена роль.");
      }

      router.refresh();
    } catch (err) {
      setMessage(
        err instanceof Error
          ? err.message
          : "Не удалось войти в аккаунт"
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-glow auth-glow-one" />
      <div className="auth-glow auth-glow-two" />

      <section className="auth-card">
        <Link href="/login" className="auth-brand">
          <span className="auth-brand-mark">EA</span>
          <span>FORM</span>
        </Link>

        <div className="auth-heading">
          <span className="auth-overline">YOUR FORM. YOUR RULES.</span>
          <h1>С возвращением</h1>
          <p>
            {inviteToken
              ? "Войди в аккаунт, чтобы завершить принятие приглашения"
              : "Войди в аккаунт, чтобы продолжить работу"}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleLogin}>
          <label className="auth-field">
            <span>Email</span>
            <input
              required
              type="email"
              autoComplete="email"
              placeholder="example@mail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </label>

          <label className="auth-field">
            <span>Пароль</span>
            <input
              required
              type="password"
              autoComplete="current-password"
              placeholder="Введите пароль"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>

          {message && <div className="auth-error">{message}</div>}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? inviteToken
                ? "Завершаем регистрацию..."
                : "Входим..."
              : "Войти в аккаунт"}
            {!loading && <span>→</span>}
          </button>
        </form>

        {!inviteToken && (
          <>
            <div className="auth-divider">
              <span />
              <span>НОВЫЙ В EA FORM?</span>
              <span />
            </div>

            <p className="auth-register">
              Ещё нет аккаунта?
              <Link href="/register"> Создать аккаунт</Link>
            </p>
          </>
        )}
      </section>

      <footer className="auth-footer">
        <span>EA FORM</span>
        <span>ТВОЯ ФОРМА. ТВОИ ПРАВИЛА.</span>
      </footer>
    </main>
  );
}
