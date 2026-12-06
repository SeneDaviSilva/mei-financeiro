
"use client";

import type { TransactionDto } from "@/application/financial/financial.dto";

import { Button } from "@/presentation/components/ui/button";

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/presentation/components/ui/alert-dialog";

import { formatMoney } from "@/presentation/lib/format-money";

interface TransactionDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transaction: TransactionDto | null;
  onConfirm: (transaction: TransactionDto) => void;
  isSubmitting?: boolean;
  serverError?: string | null;
}

export function TransactionDeleteDialog({
  open,
  onOpenChange,
  transaction,
  onConfirm,
  isSubmitting = false,
  serverError = null,
}: TransactionDeleteDialogProps) {
  if (!transaction) {
    return null;
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={onOpenChange}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            Excluir lançamento?
          </AlertDialogTitle>

          <AlertDialogDescription>
            Você está prestes a excluir permanentemente este
            lançamento financeiro. Essa ação não poderá ser
            desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2 rounded-lg bg-muted/50 p-3">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Descrição
            </p>

            <p className="font-medium">
              {transaction.description}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                Categoria
              </p>

              <p className="text-sm font-medium">
                {transaction.categoryName}
              </p>
            </div>

            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">
                Tipo
              </p>

              <p className="text-sm font-medium">
                {transaction.type === "INCOME"
                  ? "Receita"
                  : "Despesa"}
              </p>
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              Valor
            </p>

            <p className="text-lg font-semibold tabular-nums">
              {formatMoney(transaction.amountCents)}
            </p>
          </div>
        </div>

        {serverError && (
          <div
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            {serverError}
          </div>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isSubmitting}>
            Cancelar
          </AlertDialogCancel>

          <Button
            type="button"
            variant="destructive"
            disabled={isSubmitting}
            onClick={() => onConfirm(transaction)}
          >
            {isSubmitting ? "Excluindo..." : "Excluir lançamento"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
