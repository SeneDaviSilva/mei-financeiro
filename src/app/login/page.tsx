
import { Suspense } from "react";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/infrastructure/database/supabase/server";
import { LoginForm } from "@/presentation/components/auth/login-form";
import {
  Card,
  CardContent,
  CardHeader,
} from "@/presentation/components/ui/card";
import { Skeleton } from "@/presentation/components/ui/skeleton";

interface LoginPageProps {
  searchParams: Promise<{ senha?: string | string[] }>;
}

function LoginCardSkeleton() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <Skeleton className="h-7 w-64" />
        <Skeleton className="h-4 w-full" />
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-4 w-16" />
          <Skeleton className="h-9 w-full" />
        </div>
        <Skeleton className="h-9 w-full" />
      </CardContent>
    </Card>
  );
}

async function LoginSessionGate({ searchParams }: LoginPageProps) {
  const supabase = await createSupabaseServerClient();

  const { data, error } = await supabase.auth.getClaims();

  if (!error && data?.claims?.sub) {
    redirect("/dashboard");
  }

  const { senha } = await searchParams;
  const notice =
    senha === "redefinida"
      ? "Senha redefinida com sucesso. Entre com a sua nova senha."
      : undefined;

  return <LoginForm notice={notice} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Suspense fallback={<LoginCardSkeleton />}>
        <LoginSessionGate searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
