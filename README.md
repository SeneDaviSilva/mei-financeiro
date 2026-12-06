# Sistema de Organização Financeira para MEI

Aplicação web desenvolvida como **Projeto de Extensão Acadêmica (PEX 2)** com foco em auxiliar **Microempreendedores Individuais (MEIs)**, autônomos e pequenos negócios no controle prático de receitas, despesas, limite anual de faturamento e acompanhamento mensal das guias do **DAS (Documento de Arrecadação do Simples Nacional)**.

---

## Funcionalidades Principais

- **Autenticação e Isolamento por Usuário:**
  - Cadastro com validação de senha forte (mínimo de 8 caracteres com letras maiúsculas, minúsculas e números) e recuperação de senha (`/forgot-password` e `/reset-password`) via Supabase Auth.
  - Login protegido por cookies `HttpOnly`, bloqueio temporário contra tentativas repetidas (*rate limiting*), campo anti-bot (*honeypot*) e cabeçalhos HTTP de segurança.
  - Isolamento estrito de dados no PostgreSQL por meio de políticas **Row Level Security (RLS)**: cada empreendedor acessa exclusivamente seus próprios registros.
- **Dashboard Financeiro (`/dashboard`):**
  - Indicadores mensais e anuais de receitas, despesas e saldo.
  - **Termômetro do MEI:** monitoramento do faturamento bruto anual frente ao teto do MEI (padrão de R$ 81.000,00 ou personalizado no perfil), com alertas de proximidade (80%), estouro do limite e tolerância de 20%.
  - Gráficos interativos de fluxo de caixa mensal (12 meses) e distribuição por categorias.
- **Gestão de Lançamentos e Livro-Caixa (`/transactions`):**
  - Cadastro, edição e exclusão de entradas (receitas) e saídas (despesas).
  - Filtros combinados por mês, ano, tipo de movimentação e categoria.
  - Exportação do **Livro-Caixa mensal em Excel (`.xlsx`)** em ordem cronológica com totais consolidados.
- **Controle Anual de Guias DAS (`/das`):**
  - Configuração do perfil do negócio (nome fantasia, CNPJ opcional com máscara automática e validação pelos dígitos verificadores da Receita Federal, teto anual e valor mensal do DAS).
  - Geração automática das 12 competências do ano com vencimento padrão no dia 20 do mês subsequente.
  - Acompanhamento de situação (**Pendente**, **Vencida** e **Paga**) e registro/desmarcação de pagamento.
- **Interface Responsiva e Acessível:**
  - Layout adaptável para computadores e celulares, com alternância entre **tema claro e escuro**.

---

## Tecnologias Utilizadas

- **Front-end e Full-Stack:** [Next.js 16](https://nextjs.org/) (App Router, Server Actions, Cache Components), [React 19](https://react.dev/) e [TypeScript 5](https://www.typescriptlang.org/)
- **Estilização e Componentes:** [Tailwind CSS 4](https://tailwindcss.com/), [shadcn/ui](https://ui.shadcn.com/), Radix UI, [Recharts](https://recharts.org/) e Lucide Icons
- **Banco de Dados e Autenticação:** [Supabase](https://supabase.com/) (`@supabase/supabase-js` e `@supabase/ssr`) com PostgreSQL e RLS
- **Validação e Relatórios:** [Zod 4](https://zod.dev/) e SheetJS (`xlsx`)
- **Qualidade e Testes:** [Vitest 5](https://vitest.dev/) e ESLint 9

---

## Arquitetura do Projeto

O sistema segue os princípios de **Clean Architecture** e **Domain-Driven Design (DDD)**, mantendo as regras de negócio desacopladas de frameworks externos e banco de dados:

```text
src/
├── domain/          # Entidades, Value Objects (Money, CalendarDate, CompetencePeriod, Cnpj),
│                    # serviços de domínio (Termômetro MEI) e contratos de repositórios.
├── application/     # Casos de uso orquestradores, portas (IClock, IReportExporter) e DTOs planos.
├── infrastructure/  # Repositórios e mappers Supabase, exportador XLSX, SystemClock,
│                    # rate limiter de autenticação e Composition Root (makeUseCases).
├── presentation/    # Componentes visuais, formulários, máscaras de entrada e schemas Zod.
└── app/             # Rotas Next.js App Router, layouts protegidos, Route Handlers e Server Actions.
```

Decisões técnicas de destaque:
- **Valores monetários em centavos inteiros (`Money` / `bigint`):** evita erros de arredondamento de ponto flutuante em cálculos financeiros.
- **Datas contábeis sem fuso (`CalendarDate`):** evita deslocamentos de dia causados por conversões UTC, utilizando o fuso `America/Sao_Paulo` na porta `IClock`.
- **Agregações no banco (`security invoker`):** totais mensais e por categoria são somados por funções SQL respeitando o RLS do usuário autenticado.

---

## Como Executar Localmente

### 1. Pré-requisitos
- Node.js 20+ instalado
- Um projeto criado no [Supabase](https://supabase.com/)

### 2. Configurar o Banco de Dados no Supabase
No painel do Supabase, abra o **SQL Editor**, cole todo o conteúdo do arquivo [`database/schema.sql`](database/schema.sql) e execute. O script cria tabelas, índices, políticas RLS, funções de relatório e as categorias iniciais (pode ser executado mais de uma vez com segurança).

> **Sobre confirmação de e-mail no plano gratuito:** no ambiente de demonstração, a opção **Confirm email** (*Authentication → Sign In / Providers → Email*) é mantida desativada devido ao limite de envios por hora do SMTP padrão do Supabase, permitindo que novos cadastros entrem diretamente no painel. Em produção com SMTP próprio (como Resend ou Brevo), a confirmação de e-mail pode ser reativada sem alterações no código.

### 3. Configurar Variáveis de Ambiente
Na raiz do diretório `mei-financeiro`, crie um arquivo `.env.local` com base no `.env.example`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=SUA-CHAVE-PUBLICA
```

> Nunca utilize ou exponha a chave privada `service_role` / `sb_secret` na aplicação.

### 4. Instalar Dependências e Iniciar

```bash
npm install
npm run dev
```

Acesse `http://localhost:3000` no navegador.

---

## Scripts Disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor de desenvolvimento |
| `npm run build` | Gera o build otimizado de produção |
| `npm run start` | Inicia o servidor de produção após o build |
| `npm run lint` | Executa a verificação estática com ESLint |
| `npm test` | Executa a suíte completa de testes unitários e de integração (Vitest) |

---

## Licença e Finalidade

Projeto desenvolvido para fins acadêmicos e de extensão universitária (**PEX 2**), voltado ao apoio à gestão financeira de Microempreendedores Individuais.
