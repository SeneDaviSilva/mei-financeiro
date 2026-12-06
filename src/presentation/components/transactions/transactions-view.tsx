"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Plus } from "lucide-react";

import type {
  CategoryDto,
  TransactionDto,
} from "@/application/financial/financial.dto";
import {
  createTransactionAction,
  deleteTransactionAction,
  updateTransactionAction,
} from "@/app/actions/transactions";
import { TransactionDeleteDialog } from "@/presentation/components/transactions/transaction-delete-dialog";
import { TransactionDialog } from "@/presentation/components/transactions/transaction-dialog";
import { TransactionFilters } from "@/presentation/components/transactions/transaction-filters";
import { TransactionTable } from "@/presentation/components/transactions/transaction-table";
import { Button } from "@/presentation/components/ui/button";
import { Card, CardContent } from "@/presentation/components/ui/card";
import { formatMoney } from "@/presentation/lib/format-money";
import type {
  CreateTransactionParsed,
  UpdateTransactionParsed,
} from "@/presentation/schemas/transaction.schema";

type TransactionTypeFilter = CategoryDto["type"];

const MONTH_LABELS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

interface TransactionsViewProps {
  month?: number;
  year?: number;
  todayIso: string;
  type?: TransactionTypeFilter;
  categoryId?: string;
  transactions: readonly TransactionDto[];
  categories: readonly CategoryDto[];
  availableYears: readonly number[];
  activeMonthsInYear: readonly number[];
  hasCompanyProfile: boolean;
}

function buildTransactionsUrl(params: {
  month?: number;
  year?: number;
  type?: TransactionTypeFilter;
  categoryId?: string;
}): string {
  const search = new URLSearchParams();
  if (params.month !== undefined) {
    search.set("month", String(params.month));
  }
  if (params.year !== undefined) {
    search.set("year", String(params.year));
  }
  if (params.type) {
    search.set("type", params.type);
  }
  if (params.categoryId) {
    search.set("categoryId", params.categoryId);
  }

  const query = search.toString();
  return query ? `/transactions?${query}` : "/transactions";
}

function sortByDateDescending(
  items: readonly TransactionDto[],
): TransactionDto[] {
  return [...items].sort((a, b) => b.date.localeCompare(a.date));
}

export function TransactionsView({
  month,
  year,
  todayIso,
  type,
  categoryId,
  transactions,
  categories,
  availableYears,
  activeMonthsInYear,
  hasCompanyProfile,
}: TransactionsViewProps) {
  const router = useRouter();
  const [isNavigating, startNavigateTransition] = useTransition();

  const latestFiltersRef = useRef({ month, year, type, categoryId });

  useEffect(() => {
    latestFiltersRef.current = { month, year, type, categoryId };
  }, [month, year, type, categoryId]);

  const [prevServerTransactions, setPrevServerTransactions] =
    useState(transactions);
  const [displayedTransactions, setDisplayedTransactions] =
    useState<readonly TransactionDto[]>(transactions);

  if (transactions !== prevServerTransactions) {
    setPrevServerTransactions(transactions);
    setDisplayedTransactions(transactions);
  }

  const [createOpen, setCreateOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] =
    useState<TransactionDto | null>(null);
  const [deletingTransaction, setDeletingTransaction] =
    useState<TransactionDto | null>(null);

  const [isMutating, setIsMutating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);

  const todayYear = Number(todayIso.slice(0, 4));
  const todayMonth = Number(todayIso.slice(5, 7));
  const defaultCreateDate =
    year !== undefined &&
    month !== undefined &&
    (year !== todayYear || month !== todayMonth)
      ? `${year}-${String(month).padStart(2, "0")}-01`
      : todayIso;

  const hasActiveFilters =
    month !== undefined ||
    year !== undefined ||
    type !== undefined ||
    categoryId !== undefined;

  const otherMonthsWithData =
    month !== undefined
      ? activeMonthsInYear.filter((activeMonth) => activeMonth !== month)
      : [];

  const incomeTotalCents = displayedTransactions
    .filter((item) => item.type === "INCOME")
    .reduce((acc, item) => acc + item.amountCents, 0);

  const expenseTotalCents = displayedTransactions
    .filter((item) => item.type === "EXPENSE")
    .reduce((acc, item) => acc + item.amountCents, 0);

  const balanceTotalCents = incomeTotalCents - expenseTotalCents;

  function applyFilterUpdate(
    patch: Partial<{
      month: number | undefined;
      year: number | undefined;
      type: TransactionTypeFilter | undefined;
      categoryId: string | undefined;
    }>,
  ) {
    const next = {
      ...latestFiltersRef.current,
      ...patch,
    };
    latestFiltersRef.current = next;

    startNavigateTransition(() => {
      router.push(buildTransactionsUrl(next));
    });
  }

  async function handleCreateSubmit(data: CreateTransactionParsed) {
    setIsMutating(true);
    setDialogError(null);
    setStatusNotice(null);

    const result = await createTransactionAction(data);
    setIsMutating(false);

    if (!result.ok) {
      setDialogError(result.error);
      return;
    }

    setCreateOpen(false);

    const savedYear = Number(result.data.date.slice(0, 4));
    const savedMonth = Number(result.data.date.slice(5, 7));
    const samePeriod =
      (year === undefined || savedYear === year) &&
      (month === undefined || savedMonth === month);
    const matchesType = !type || result.data.type === type;
    const matchesCategory = !categoryId || result.data.categoryId === categoryId;

    if (samePeriod && matchesType && matchesCategory) {
      setDisplayedTransactions((current) =>
        sortByDateDescending([result.data, ...current]),
      );
      setStatusNotice("Lançamento cadastrado com sucesso.");
      router.refresh();
      return;
    }

    const monthName = MONTH_LABELS[savedMonth - 1] ?? String(savedMonth);
    setStatusNotice(
      `Lançamento registrado! Exibindo a competência ${monthName} de ${savedYear}.`,
    );
    applyFilterUpdate({
      month: savedMonth,
      year: savedYear,
      type: undefined,
      categoryId: undefined,
    });
    router.refresh();
  }

  async function handleEditSubmit(data: UpdateTransactionParsed) {
    setIsMutating(true);
    setDialogError(null);
    setStatusNotice(null);

    const result = await updateTransactionAction(data);
    setIsMutating(false);

    if (!result.ok) {
      setDialogError(result.error);
      return;
    }

    setEditingTransaction(null);

    const savedYear = Number(result.data.date.slice(0, 4));
    const savedMonth = Number(result.data.date.slice(5, 7));
    const samePeriod =
      (year === undefined || savedYear === year) &&
      (month === undefined || savedMonth === month);
    const matchesType = !type || result.data.type === type;
    const matchesCategory = !categoryId || result.data.categoryId === categoryId;

    if (samePeriod && matchesType && matchesCategory) {
      setDisplayedTransactions((current) =>
        sortByDateDescending(
          current.map((item) =>
            item.id === result.data.id ? result.data : item,
          ),
        ),
      );
      setStatusNotice("Lançamento atualizado com sucesso.");
      router.refresh();
      return;
    }

    const monthName = MONTH_LABELS[savedMonth - 1] ?? String(savedMonth);
    setStatusNotice(
      `Lançamento atualizado! Exibindo a competência ${monthName} de ${savedYear}.`,
    );
    applyFilterUpdate({
      month: savedMonth,
      year: savedYear,
      type: undefined,
      categoryId: undefined,
    });
    router.refresh();
  }

  async function handleDeleteConfirm(transaction: TransactionDto) {
    setIsMutating(true);
    setDeleteError(null);
    setStatusNotice(null);

    const result = await deleteTransactionAction({ id: transaction.id });
    setIsMutating(false);

    if (!result.ok) {
      setDeleteError(result.error);
      return;
    }

    setDeletingTransaction(null);
    setDisplayedTransactions((current) =>
      current.filter((item) => item.id !== transaction.id),
    );
    setStatusNotice("Lançamento excluído com sucesso.");
    router.refresh();
  }

  async function handleExportCashBook() {
    setIsExporting(true);
    setPageError(null);

    const exportMonth = month ?? todayMonth;
    const exportYear = year ?? todayYear;

    try {
      const response = await fetch(
        `/api/reports/cash-book?month=${exportMonth}&year=${exportYear}`,
      );

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        setPageError(
          body?.error ??
            "Não foi possível exportar o livro-caixa neste momento.",
        );
        return;
      }

      const blob = await response.blob();
      const disposition = response.headers.get("Content-Disposition") ?? "";
      const filenameMatch = /filename="([^"]+)"/.exec(disposition);
      const filename =
        filenameMatch?.[1] ??
        `livro-caixa-${exportYear}-${String(exportMonth).padStart(2, "0")}.xlsx`;

      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);

      if (month === undefined) {
        const monthName = MONTH_LABELS[exportMonth - 1] ?? String(exportMonth);
        setStatusNotice(
          `Livro-caixa de ${monthName} de ${exportYear} exportado. Para outro mês, selecione a competência nos filtros.`,
        );
      }
    } catch {
      setPageError("Não foi possível exportar o livro-caixa neste momento.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>
            {displayedTransactions.length === 1
              ? hasActiveFilters
                ? "1 lançamento encontrado no filtro atual."
                : "1 lançamento no histórico."
              : hasActiveFilters
                ? `${displayedTransactions.length} lançamentos encontrados no filtro atual.`
                : `${displayedTransactions.length} lançamentos no histórico.`}
            {isNavigating ? " Atualizando…" : ""}
          </span>

          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={() => {
                setStatusNotice(null);
                applyFilterUpdate({
                  month: undefined,
                  year: undefined,
                  type: undefined,
                  categoryId: undefined,
                });
              }}
            >
              Limpar filtros
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            disabled={isExporting}
            onClick={handleExportCashBook}
          >
            <Download className="size-4" />
            {isExporting ? "Exportando..." : "Exportar livro-caixa"}
          </Button>

          <Button
            type="button"
            onClick={() => {
              setDialogError(null);
              setCreateOpen(true);
            }}
          >
            <Plus className="size-4" />
            Novo lançamento
          </Button>
        </div>
      </div>

      {!hasCompanyProfile && (
        <div className="flex flex-col gap-2 rounded-lg border bg-muted/40 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">
            Preencha os dados do seu negócio para habilitar a exportação do
            livro-caixa e a emissão das guias DAS.
          </p>

          <Button asChild variant="outline" size="sm" className="shrink-0">
            <Link href="/das">Configurar perfil MEI</Link>
          </Button>
        </div>
      )}

      {statusNotice && (
        <div
          role="status"
          className="rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
        >
          {statusNotice}
        </div>
      )}

      {pageError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {pageError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Receitas no filtro</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatMoney(incomeTotalCents)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Despesas no filtro</p>
            <p className="mt-1 text-xl font-semibold tabular-nums text-rose-600 dark:text-rose-400">
              {formatMoney(expenseTotalCents)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-4">
            <p className="text-xs text-muted-foreground">Saldo do filtro</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {formatMoney(balanceTotalCents)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6">
          <TransactionFilters
            month={month}
            year={year}
            type={type}
            categoryId={categoryId}
            categories={categories}
            availableYears={availableYears}
            onMonthChange={(nextMonth) => {
              setStatusNotice(null);
              applyFilterUpdate({
                month: nextMonth,
                year:
                  nextMonth !== undefined
                    ? (latestFiltersRef.current.year ?? todayYear)
                    : latestFiltersRef.current.year,
              });
            }}
            onYearChange={(nextYear) => {
              setStatusNotice(null);
              applyFilterUpdate({
                year: nextYear,
                month:
                  nextYear === undefined
                    ? undefined
                    : latestFiltersRef.current.month,
              });
            }}
            onTypeChange={(nextType) => {
              setStatusNotice(null);
              applyFilterUpdate({ type: nextType, categoryId: undefined });
            }}
            onCategoryChange={(nextCategoryId) => {
              setStatusNotice(null);
              applyFilterUpdate({ categoryId: nextCategoryId });
            }}
          />
        </CardContent>
      </Card>

      {displayedTransactions.length === 0 &&
        month !== undefined &&
        year !== undefined &&
        otherMonthsWithData.length > 0 && (
        <div className="flex flex-col gap-3 rounded-lg border bg-muted/40 p-4 text-sm sm:flex-row sm:items-center sm:justify-between">
          <p className="text-muted-foreground">
            Não há lançamentos em{" "}
            <strong className="text-foreground">
              {MONTH_LABELS[month - 1]} de {year}
            </strong>
            , mas você já possui movimentações em {year} nos meses:
          </p>

          <div className="flex flex-wrap gap-2">
            {otherMonthsWithData.map((otherMonth) => (
              <Button
                key={otherMonth}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setStatusNotice(null);
                  applyFilterUpdate({
                    month: otherMonth,
                    type: undefined,
                    categoryId: undefined,
                  });
                }}
              >
                {MONTH_LABELS[otherMonth - 1]}
              </Button>
            ))}
          </div>
        </div>
      )}

      <TransactionTable
        transactions={displayedTransactions}
        onEdit={(transaction) => {
          setDialogError(null);
          setEditingTransaction(transaction);
        }}
        onDelete={(transaction) => {
          setDeleteError(null);
          setDeletingTransaction(transaction);
        }}
      />

      <TransactionDialog
        mode="create"
        open={createOpen}
        onOpenChange={(open) => {
          if (!isMutating) {
            setCreateOpen(open);
          }
        }}
        categories={categories}
        defaultDate={defaultCreateDate}
        isSubmitting={isMutating}
        serverError={dialogError}
        onSubmit={handleCreateSubmit}
      />

      {editingTransaction && (
        <TransactionDialog
          mode="edit"
          open={Boolean(editingTransaction)}
          onOpenChange={(open) => {
            if (!isMutating && !open) {
              setEditingTransaction(null);
            }
          }}
          transaction={editingTransaction}
          categories={categories}
          isSubmitting={isMutating}
          serverError={dialogError}
          onSubmit={handleEditSubmit}
        />
      )}

      <TransactionDeleteDialog
        open={Boolean(deletingTransaction)}
        onOpenChange={(open) => {
          if (!isMutating && !open) {
            setDeletingTransaction(null);
          }
        }}
        transaction={deletingTransaction}
        isSubmitting={isMutating}
        serverError={deleteError}
        onConfirm={handleDeleteConfirm}
      />
    </div>
  );
}
