"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Invitation = {
  email: string;
  clientName: string;
  expiresAt: string;
};

async function readApiResponse(response: Response) {
  const contentType = response.headers.get("content-type") || "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      `Сервер вернул некорректный ответ (${response.status}). Попробуйте обновить страницу.`
    );
  }

  return response.json();
}

export default function InviteClient({ token }: { token: string }) {
  const router = useRouter();

  const [invitation, setInvitation] = useState<Invitation | null>(null);
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [registrationSubmitted, setRegistrationSubmitted] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      try {
        const response = await fetch(
          `/api/invitations?token=${encodeURIComponent(token)}`
        );

        const data = await readApiResponse(response);

        if (!response.ok) {
          throw new Error(data.error || "Не удалось проверить приглашение");
        }

        if (cancelled) return;

        setInvitation(data);
        setFullName(data.clientName || "");

        const supabase = createClient();

        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (user && user.email_confirmed_at) {
          const acceptResponse = await fetch("/api/invitations/accept", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ token }),
          });

          const acceptData = await readApiResponse(acceptResponse);

          if (!acceptResponse.ok) {
            throw new Error(
              acceptData.error || "Не удалось принять приглашение"
            );
          }

          router.replace("/");
          router.refresh();
          return;
        }

        if (user?.email) {
          setMessage(
            "В аккаунте уже выполнен вход. Подтверди email и снова открой ссылку приглашения."
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Произошла ошибка"
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [token, router]);

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setMessage("");

    if (!invitation) return;

    setSubmitting(true);

    try {
      const supabase = createClient();

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: invitation.email,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback?token=${encodeURIComponent(token)}`,
        },
      });

      if (signUpError) {
        throw signUpError;
      }

      if (data.session) {
        const response = await fetch("/api/invitations/accept", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ token }),
        });

        const result = await readApiResponse(response);

        if (!response.ok) {
          throw new Error(
            result.error || "Не удалось принять приглашение"
          );
        }

        router.replace("/");
        router.refresh();
        return;
      }

      setPassword("");
      setRegistrationSubmitted(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Не удалось создать аккаунт"
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="auth-brand-name">
              EA <span>FORM</span>
            </div>
            <p>YOUR FORM. YOUR RULES.</p>
          </div>

          <div className="auth-heading">
            <h1>Проверяем приглашение</h1>
            <p>Подготавливаем регистрацию...</p>
          </div>
        </div>
      </main>
    );
  }

  if (error && !invitation) {
    return (
      <main className="auth-page">
        <div className="auth-card">
          <div className="auth-brand">
            <div className="auth-brand-name">
              EA <span>FORM</span>
            </div>
            <p>YOUR FORM. YOUR RULES.</p>
          </div>

          <div className="auth-heading">
            <h1>Приглашение недействительно</h1>
            <p>{error}</p>
          </div>

          <p className="auth-footer">
            <Link href="/login">Перейти ко входу</Link>
          </p>
        </div>
      </main>
    );
  }

  if (!invitation) return null;

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-name">
            EA <span>FORM</span>
          </div>
          <p>YOUR FORM. YOUR RULES.</p>
        </div>

        {registrationSubmitted ? (
          <div className="invite-success">
            <div className="invite-success-icon">✓</div>

            <div className="auth-heading">
              <h1>Аккаунт создан!</h1>
              <p>
                Остался последний шаг — подтверди свой email.
                Мы отправили письмо на адрес:
              </p>
              <strong className="invite-success-email">
                {invitation.email}
              </strong>
            </div>

            <div className="invite-success-note">
              Открой письмо от EA FORM и нажми на ссылку подтверждения.
              После этого ты сможешь войти в свой аккаунт.
            </div>

            <Link href="/login" className="auth-submit invite-success-button">
              Перейти ко входу <span>→</span>
            </Link>

            <p className="invite-success-hint">
              Не видишь письмо? Проверь папку «Спам».
            </p>
          </div>
        ) : (
          <>
            <div className="auth-heading">
              <h1>Присоединиться к команде</h1>
              <p>Тренер приглашает вас присоединиться к EA FORM</p>
            </div>

            <form className="auth-form" onSubmit={handleRegister}>
              <div className="auth-field">
                <label htmlFor="fullName">Ваше имя</label>
                <input
                  id="fullName"
                  required
                  minLength={2}
                  autoComplete="name"
                  placeholder="Алексей"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>

              <div className="auth-field">
                <label htmlFor="inviteEmail">Email</label>
                <input
                  id="inviteEmail"
                  type="email"
                  value={invitation.email}
                  readOnly
                />
              </div>

              <div className="auth-field">
                <label htmlFor="invitePassword">Пароль</label>
                <input
                  id="invitePassword"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Минимум 6 символов"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <button
                className="auth-submit"
                type="submit"
                disabled={submitting}
              >
                {submitting
                  ? "Создаём аккаунт..."
                  : "Принять приглашение"}
              </button>
            </form>

            {error && <p className="auth-message">{error}</p>}

            {message && (
              <p
                style={{
                  color: "#22c55e",
                  fontSize: "13px",
                  lineHeight: "1.5",
                  border: "none",
                  background: "transparent",
                  padding: 0,
                  margin: "12px 0 0",
                }}
              >
                {message}
              </p>
            )}

            <p className="auth-footer">
              Уже есть аккаунт? <Link href="/login">Войти</Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}