
import { requireAuth } from "@/infrastructure/auth/require-auth";

export default async function ProtectedLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAuth();

  return children;
}
