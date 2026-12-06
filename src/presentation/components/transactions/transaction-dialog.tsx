
"use client";

import type {
  CategoryDto,
  TransactionDto,
} from "@/application/financial/financial.dto";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/presentation/components/ui/dialog";

import { TransactionForm } from "@/presentation/components/transactions/transaction-form";

import type {
  CreateTransactionParsed,
  UpdateTransactionParsed,
} from "@/presentation/schemas/transaction.schema";

interface CommonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  categories: readonly CategoryDto[];
  defaultDate?: string;
  isSubmitting?: boolean;
  serverError?: string | null;
}

type TransactionDialogProps = CommonDialogProps &
  (
    | {
        mode: "create";
        onSubmit: (data: CreateTransactionParsed) => void;
      }
    | {
        mode: "edit";
        transaction: TransactionDto;
        onSubmit: (data: UpdateTransactionParsed) => void;
      }
  );

export function TransactionDialog(props: TransactionDialogProps) {
  const isEditing = props.mode === "edit";

  return (
    <Dialog
      open={props.open}
      onOpenChange={props.onOpenChange}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {isEditing
              ? "Editar lançamento"
              : "Novo lançamento"}
          </DialogTitle>

          <DialogDescription>
            {isEditing
              ? "Atualize os dados da movimentação financeira."
              : "Preencha os dados para cadastrar uma nova movimentação."}
          </DialogDescription>
        </DialogHeader>

        {props.mode === "create" ? (
          <TransactionForm
            key={`create:${props.defaultDate ?? ""}`}
            mode="create"
            categories={props.categories}
            defaultDate={props.defaultDate}
            isSubmitting={props.isSubmitting}
            serverError={props.serverError}
            onSubmit={props.onSubmit}
            onCancel={() => props.onOpenChange(false)}
          />
        ) : (
          <TransactionForm
            key={props.transaction.id}
            mode="edit"
            transaction={props.transaction}
            categories={props.categories}
            isSubmitting={props.isSubmitting}
            serverError={props.serverError}
            onSubmit={props.onSubmit}
            onCancel={() => props.onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
