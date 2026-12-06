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

interface TransactionsViewProps {
  month: number;
  year: number;
  type?: TransactionTypeFilter;
  categoryId?: string;
  transactions: readonly TransactionDto[];
  categories: readonly CategoryDto[];
  availableYears: readonly number[];
  hasCompanyProfile: boolean;
}

function buildTransactionsUrl(params: {
  month: number;
  year: number;
  type?: TransactionTypeFilter;
  categoryId?: string;
}): string {
  const search = new URLSearchParams();
  search.set("month", String(params.month));
  search.set("year", String(params.year));

  if (params.type) {
    search.set("type", params.type);
  }
  if (params.categoryId) {
    search.set("categoryId", params.categoryId);
  }

  return `/transactions?${search.toString()}`;
}

export function TransactionsView({
  month,
  year,
  type,
  categoryId,
  transactions,
  categories,
  availableYears,
  hasCompanyProfile,
}: TransactionsViewProps) {
  const router = useRouter();
  const [isNavigating, startNavigateTransition] = useTransition();

  const latestFiltersRef = useRef({ month, year, type, categoryId });

  useEffect(() => {
    latestFiltersRef.current = { month, year, type, categoryId };
  }, [month, year, type, categoryId]);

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

  const incomeTotalCents = transactions
    .filter((item) => item.type === "INCOME")
    .reduce((acc, item) => acc + item.amountCents, 0);

  const expenseTotalCents = transactions
    .filter((item) => item.type === "EXPENSE")
    .reduce((acc, item) => acc + item.amountCents, 0);

  const balanceTotalCents = incomeTotalCents - expenseTotalCents;

  function applyFilterUpdate(
    patch: Partial<{
      month: number;
      year: number;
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

    const result = await createTransactionAction(data);
    setIsMutating(false);

    if (!result.ok) {
      setDialogError(result.error);
      return;
    }

    setCreateOpen(false);
    router.refresh();
  }

  async function handleEditSubmit(data: UpdateTransactionParsed) {
    setIsMutating(true);
    setDialogError(null);

    const result = await updateTransactionAction(data);
    setIsMutating(false);

    if (!result.ok) {
      setDialogError(result.error);
      return;
    }

    setEditingTransaction(null);
    router.refresh();
  }

  async function handleDeleteConfirm(transaction: TransactionDto) {
    setIsMutating(true);
    setDeleteError(null);

    const result = await deleteTransactionAction({ id: transaction.id });
    setIsMutating(false);

    if (!result.ok) {
      setDeleteError(result.error);
      return;
    }

    setDeletingTransaction(null);
    router.refresh();
  }

  async function handleExportCashBook() {
    setIsExporting(true);
    setPageError(null);

    try {
      const response = await fetch(
        `/api/reports/cash-book?month=${month}&year=${year}`,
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
        `livro-caixa-${year}-${String(month).padStart(2, "0")}.xlsx`;

      const downloadUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = downloadUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(downloadUrl);
    } catch {
      setPageError("Não foi possível exportar o livro-caixa neste momento.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="text-sm text-muted-foreground">
          {transactions.length === 1
            ? "1 lançamento encontrado no filtro atual."
            : `${transactions.length} lançamentos encontrados no filtro atual.`}
          {isNavigating ? " Atualizando…" : ""}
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
            onMonthChange={(nextMonth) =>
              applyFilterUpdate({ month: nextMonth })
            }
            onYearChange={(nextYear) => applyFilterUpdate({ year: nextYear })}
            onTypeChange={(nextType) =>
              applyFilterUpdate({ type: nextType, categoryId: undefined })
            }
            onCategoryChange={(nextCategoryId) =>
              applyFilterUpdate({ categoryId: nextCategoryId })
            }
          />
        </CardContent>
      </Card>

      <TransactionTable
        transactions={transactions}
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
