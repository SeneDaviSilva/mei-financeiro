
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/infrastructure/database/supabase/server";

export async function requireAuth(): Promise<string> {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.getClaims();

  const userId = data?.claims?.sub;

  if (error || typeof userId !== "string" || !userId) {
    redirect("/login");
  }

  return userId;
}
