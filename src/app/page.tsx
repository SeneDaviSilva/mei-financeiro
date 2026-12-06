
import { AppShell } from "@/presentation/components/layout/app-shell";
import { Button } from "@/presentation/components/ui/button";

export default function Home() {
  return (
    <AppShell
      title="Dashboard"
      description="Visão geral da sua organização financeira."
      activeItem="dashboard"
    >
      <div className="flex min-h-[calc(100vh-8rem)] flex-col items-center justify-center gap-4">
        <h2 className="text-2xl font-semibold">
          Organização Financeira MEI
        </h2>

        <p className="text-muted-foreground">
          Estrutura visual inicial concluída.
        </p>

        <Button>Teste do shadcn/ui</Button>
      </div>
    </AppShell>
  );
}
