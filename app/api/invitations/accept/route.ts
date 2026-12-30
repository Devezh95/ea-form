
import { NextResponse } from "next/server";
import { createHash } from "crypto";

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

    // 2. Проверяем подтверждение email
    if (!user.email || !user.email_confirmed_at) {
      return NextResponse.json(
        { error: "Сначала подтвердите email" },
        { status: 403 }
      );
    }

    // 3. Получаем токен
    const body = await request.json().catch(() => null);

    const token =
      typeof body?.token === "string" ? body.token.trim() : "";

    if (!/^[0-9a-f]{64}$/i.test(token)) {
      return NextResponse.json(
        { error: "Некорректный токен приглашения" },
        { status: 400 }
      );
    }

    // 4. Вычисляем хеш токена
    const tokenHash = createHash("sha256")
      .update(token)
      .digest("hex");

    // 5. Вызываем атомарную SQL-функцию
    const admin = createAdminClient();

    const { data, error } = await admin.rpc(
      "accept_client_invitation",
      {
        p_token_hash: tokenHash,
        p_user_id: user.id,
        p_user_email: user.email,
      }
    );

    if (error) {
      console.error("Invitation acceptance error:", error.message);

      const errorMessage = error.message;

    if (errorMessage.includes("INVITATION_EXPIRED")) {
  return NextResponse.json(
    { error: "Срок действия приглашения истёк" },
    { status: 410 }
  );
}

if (errorMessage.includes("INVITATION_REVOKED")) {
  return NextResponse.json(
    { error: "Это приглашение было отозвано тренером" },
    { status: 410 }
  );
}

      if (
        errorMessage.includes("INVITATION_ALREADY_ACCEPTED") ||
        errorMessage.includes("CLIENT_ALREADY_LINKED")
      ) {
        return NextResponse.json(
          { error: "Приглашение уже использовано" },
          { status: 409 }
        );
      }

      if (errorMessage.includes("EMAIL_MISMATCH")) {
        return NextResponse.json(
          { error: "Email аккаунта не совпадает с приглашением" },
          { status: 403 }
        );
      }

      if (errorMessage.includes("EXISTING_ACCOUNT_NOT_ALLOWED")) {
        return NextResponse.json(
          { error: "Это приглашение предназначено для нового аккаунта" },
          { status: 403 }
        );
      }

      if (
        errorMessage.includes("INVITATION_NOT_FOUND") ||
        errorMessage.includes("PROFILE_NOT_FOUND")
      ) {
        return NextResponse.json(
          { error: "Приглашение не найдено" },
          { status: 404 }
        );
      }

      return NextResponse.json(
        { error: "Не удалось принять приглашение" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      clientId: data,
      message: "Приглашение успешно принято",
    });
  } catch (error) {
    console.error("Invitation acceptance API error:", error);

    return NextResponse.json(
      { error: "Внутренняя ошибка сервера" },
      { status: 500 }
    );
  }
}
