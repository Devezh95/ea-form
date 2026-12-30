import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);

  const code = url.searchParams.get("code");
  const token = url.searchParams.get("token");

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      return NextResponse.redirect(
        new URL("/login?error=confirmation_failed", url.origin)
      );
    }
  }

  const loginUrl = new URL("/login", url.origin);

  if (token) {
    loginUrl.searchParams.set("invite", token);
  }

  return NextResponse.redirect(loginUrl);
}