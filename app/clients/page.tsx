import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ClientsPageClient from "./ClientsPageClient";

export default async function ClientsPage() {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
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

  return <ClientsPageClient />;
}