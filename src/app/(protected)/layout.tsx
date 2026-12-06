
import { Suspense } from "react";

import { requireAuth } from "@/infrastructure/auth/require-auth";
import { Skeleton } from "@/presentation/components/ui/skeleton";

function ProtectedShellFallback() {
  return (
    <div className="flex min-h-screen bg-background">
      <div className="hidden w-64 border-r p-6 md:block">
        <Skeleton className="h-9 w-40" />
        <div className="mt-8 space-y-3">
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
        </div>
      </div>
      <div className="flex flex-1 flex-col">
        <div className="flex h-16 items-center justify-between border-b px-6">
          <Skeleton className="h-6 w-36" />
          <Skeleton className="h-8 w-24" />
        </div>
        <div className="flex-1 p-6">
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    </div>
  );
}

async function ProtectedSessionBoundary({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAuth();

  return children;
}

export default function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={<ProtectedShellFallback />}>
      <ProtectedSessionBoundary>{children}</ProtectedSessionBoundary>
    </Suspense>
  );
}
