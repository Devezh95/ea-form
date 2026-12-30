
import { NextResponse } from "next/server";
import { randomBytes, createHash } from "crypto";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  try {
    // 1. Проверяем авторизацию
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Необходима авторизация" },
        { status: 401 }
      );
    }

    // 2. Проверяем роль пользователя
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();

    if (profileError || profile?.role !== "trainer") {
      return NextResponse.json(
        { error: "Только тренер может приглашать клиентов" },
        { status: 403 }
      );
    }

    // 3. Проверяем входные данные
    const body = await request.json();

    const clientId =
      typeof body.clientId === "string" ? body.clientId : "";

    const email =
      typeof body.email === "string"
        ? body.email.trim().toLowerCase()
        : "";

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        clientId
      ) ||
      !emailPattern.test(email)
    ) {
      return NextResponse.json(
        { error: "Некорректный ID клиента или email" },
        { status: 400 }
      );
    }

    // 4. Проверяем, что клиент принадлежит тренеру
    const { data: client, error: clientError } = await supabase
      .from("clients")
      .select("id, email, user_id")
      .eq("id", clientId)
      .eq("trainer_id", user.id)
      .single();

    if (clientError || !client) {
      return NextResponse.json(
        { error: "Клиент не найден" },
        { status: 404 }
      );
    }

    if (client.user_id) {
      return NextResponse.json(
        { error: "У клиента уже есть аккаунт" },
        { status: 409 }
      );
    }

    // 5. Проверяем совпадение email с CRM-карточкой
    if (client.email?.trim().toLowerCase() !== email) {
      return NextResponse.json(
        { error: "Email не совпадает с email в карточке клиента" },
        { status: 400 }
      );
    }

    // 6. Генерируем одноразовый токен
    const token = randomBytes(32).toString("hex");

    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    const expiresAt = new Date(
      Date.now() + 24 * 60 * 60 * 1000
    ).toISOString();

    // 7. Создаём приглашение
  
    // 7. Создаём административный клиент
    const admin = createAdminClient();

    // 8. Отзываем предыдущее активное приглашение
    const { error: revokeError } = await admin
      .from("client_invitations")
      .update({
        revoked_at: new Date().toISOString(),
      })
      .eq("client_id", client.id)
      .is("accepted_at", null)
      .is("revoked_at", null);

    if (revokeError) {
      console.error("Invitation revoke error:", revokeError);

      return NextResponse.json(
        { error: "Не удалось обновить предыдущее приглашение" },
        { status: 500 }
      );
    }

    // 9. Создаём новое приглашение
    const { error: invitationError } = await admin
      .from("client_invitations")
      .insert({
        client_id: client.id,
        trainer_id: user.id,
        email,
        token_hash: tokenHash,
        expires_at: expiresAt,
      });

    if (invitationError) {
      console.error("Invitation creation error:", invitationError);

      return NextResponse.json(
        { error: "Не удалось создать приглашение" },
        { status: 500 }
      );
    }


    // 8. Возвращаем токен для дальнейшей отправки приглашения
    const inviteUrl = new URL(
  `/invite/${token}`,
  process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
).toString();

return NextResponse.json({
  success: true,
  inviteUrl,
  expiresAt,
});
  } catch (error) {
    console.error("Invitation API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token");

  if (!token || !/^[a-f0-9]{64}$/i.test(token)) {
    return NextResponse.json(
      { error: "Некорректная ссылка приглашения" },
      { status: 400 }
    );
  }

  const tokenHash = createHash("sha256")
    .update(token)
    .digest("hex");

  const admin = createAdminClient();

  const { data: invitation, error } = await admin
    .from("client_invitations")
    .select("id, client_id, email, expires_at, accepted_at, revoked_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (error) {
    return NextResponse.json(
      { error: "Не удалось проверить приглашение" },
      { status: 500 }
    );
  }

  if (!invitation) {
    return NextResponse.json(
      { error: "Приглашение не найдено" },
      { status: 404 }
    );
  }

  if (invitation.accepted_at) {
    return NextResponse.json(
      { error: "Приглашение уже использовано" },
      { status: 409 }
    );
  }

  if (invitation.revoked_at) {
    return NextResponse.json(
      { error: "Приглашение отозвано" },
      { status: 410 }
    );
  }

  if (new Date(invitation.expires_at).getTime() <= Date.now()) {
    return NextResponse.json(
      { error: "Срок действия приглашения истёк" },
      { status: 410 }
    );
  }

  const { data: client, error: clientError } = await admin
    .from("clients")
    .select("full_name")
    .eq("id", invitation.client_id)
    .maybeSingle();

  if (clientError || !client) {
    return NextResponse.json(
      { error: "Профиль клиента не найден" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    success: true,
    email: invitation.email,
    clientName: client.full_name,
    expiresAt: invitation.expires_at,
  });
}
