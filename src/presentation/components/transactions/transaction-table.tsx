
"use client";

import type { TransactionDto } from "@/application/financial/financial.dto";

import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/presentation/components/ui/button";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/presentation/components/ui/table";

import { formatMoney } from "@/presentation/lib/format-money";

interface TransactionTableProps {
  transactions: readonly TransactionDto[];
  onEdit: (transaction: TransactionDto) => void;
  onDelete: (transaction: TransactionDto) => void;
}

function formatTransactionDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);

  const localDate = new Date(year, month - 1, day);

  return new Intl.DateTimeFormat("pt-BR").format(localDate);
}

export function TransactionTable({
  transactions,
  onEdit,
  onDelete,
}: TransactionTableProps) {
  if (transactions.length === 0) {
    return (
      <div className="flex min-h-48 items-center justify-center rounded-lg border border-dashed p-6">
        <div className="space-y-2 text-center">
          <p className="font-medium">
            Nenhum lançamento encontrado
          </p>

          <p className="text-sm text-muted-foreground">
            Os lançamentos registrados aparecerão aqui.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Descrição</TableHead>
            <TableHead>Categoria</TableHead>
            <TableHead>Tipo</TableHead>
            <TableHead className="text-right">Valor</TableHead>
            <TableHead className="text-right">Ações</TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {transactions.map((transaction) => {
            const isIncome = transaction.type === "INCOME";

            return (
              <TableRow key={transaction.id}>
                <TableCell className="text-muted-foreground">
                  {formatTransactionDate(transaction.date)}
                </TableCell>

                <TableCell className="max-w-56 truncate font-medium">
                  {transaction.description}
                </TableCell>

                <TableCell>
                  {transaction.categoryName}
                </TableCell>

                <TableCell>
                  <span
                    className={
                      isIncome
                        ? "inline-flex rounded-full bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-600 dark:text-emerald-400"
                        : "inline-flex rounded-full bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-600 dark:text-rose-400"
                    }
                  >
                    {isIncome ? "Receita" : "Despesa"}
                  </span>
                </TableCell>

                <TableCell
                  className={`text-right font-medium tabular-nums ${
                    isIncome
                      ? "text-emerald-600 dark:text-emerald-400"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {isIncome ? "+ " : "− "}
                  {formatMoney(transaction.amountCents)}
                </TableCell>

                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Editar lançamento: ${transaction.description}`}
                      title="Editar lançamento"
                      onClick={() => onEdit(transaction)}
                    >
                      <Pencil className="size-4" />
                    </Button>

                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir lançamento: ${transaction.description}`}
                      title="Excluir lançamento"
                      onClick={() => onDelete(transaction)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
