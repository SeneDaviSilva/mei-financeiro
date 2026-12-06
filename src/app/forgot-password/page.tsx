import { Suspense } from "react";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/infrastructure/database/supabase/server";
import { ForgotPasswordForm } from "@/presentation/components/auth/forgot-password-form";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/presentation/components/ui/card";
import { Skeleton } from "@/presentation/components/ui/skeleton";

interface ForgotPasswordPageProps {
  searchParams: Promise<{ erro?: string | string[] }>;
}

function ForgotPasswordCardSkeleton() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <Skeleton className="h-7 w-52" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-full" />
        </div>
        <Skeleton className="h-9 w-full" />
      </CardContent>
    </Card>
  );
}

async function ForgotPasswordSessionGate({
  searchParams,
}: ForgotPasswordPageProps) {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();

  if (!error && data?.claims?.sub) {
    redirect("/dashboard");
  }

  const { erro } = await searchParams;
  const notice =
    erro === "link"
      ? "O link de recuperação é inválido ou expirou. Solicite um novo link abaixo."
      : undefined;

  return <ForgotPasswordForm notice={notice} />;
}

export default function ForgotPasswordPage({
  searchParams,
}: ForgotPasswordPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Suspense fallback={<ForgotPasswordCardSkeleton />}>
        <ForgotPasswordSessionGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
