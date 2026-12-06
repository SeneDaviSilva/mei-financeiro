
import { AppShell } from "@/presentation/components/layout/app-shell";

export default function DashboardPage() {
  return (
    <AppShell
      title="Dashboard"
      description="Visão geral da sua organização financeira."
    >
      <div className="rounded-lg border border-dashed p-8 text-center">
        <h2 className="text-lg font-semibold">
          Bem-vindo à sua organização financeira!
        </h2>

        <p className="mt-2 text-sm text-muted-foreground">
          Seu painel financeiro estará disponível aqui.
        </p>
      </div>
    </AppShell>
  );
}
