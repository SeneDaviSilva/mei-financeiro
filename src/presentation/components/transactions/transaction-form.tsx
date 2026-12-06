
"use client";

import { useState, type FormEvent } from "react";

import type {
  CategoryDto,
  TransactionDto,
} from "@/application/financial/financial.dto";

import {
  createTransactionSchema,
  updateTransactionSchema,
  type CreateTransactionParsed,
  type UpdateTransactionParsed,
} from "@/presentation/schemas/transaction.schema";

import { Button } from "@/presentation/components/ui/button";
import { Input } from "@/presentation/components/ui/input";
import { Label } from "@/presentation/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";
import { sanitizeMoneyInput } from "@/presentation/lib/input-masks";

type TransactionType = CategoryDto["type"];

const UNSELECTED = "__unselected__";

interface CommonFormProps {
  categories: readonly CategoryDto[];
  onCancel: () => void;
  defaultDate?: string;
  isSubmitting?: boolean;
  serverError?: string | null;
}

type TransactionFormProps = CommonFormProps &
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

function centsToInput(cents: number): string {
  const reais = Math.floor(cents / 100);
  const centavos = String(cents % 100).padStart(2, "0");

  return `${reais},${centavos}`;
}

export function TransactionForm(props: TransactionFormProps) {
  const isEditing = props.mode === "edit";

  const [type, setType] = useState<TransactionType | undefined>(
    isEditing ? props.transaction.type : undefined
  );

  const [amount, setAmount] = useState(
    isEditing ? centsToInput(props.transaction.amountCents) : ""
  );

  const [date, setDate] = useState(
    isEditing ? props.transaction.date : (props.defaultDate ?? "")
  );

  const [description, setDescription] = useState(
    isEditing ? props.transaction.description : ""
  );

  const [categoryId, setCategoryId] = useState(
    isEditing ? props.transaction.categoryId : ""
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const filteredCategories = props.categories.filter(
    (category) => category.type === type
  );

  const categoryExists = filteredCategories.some(
    (category) => category.id === categoryId
  );

  const categoryOptions =
    isEditing &&
    !categoryExists &&
    props.mode === "edit"
      ? [
          ...filteredCategories,
          {
            id: props.transaction.categoryId,
            name: props.transaction.categoryName,
            type: props.transaction.type,
          },
        ]
      : filteredCategories;

  function clearError(field: string) {
    setErrors((current) => {
      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function handleTypeChange(value: string) {
    const nextType: TransactionType | undefined =
      value === "INCOME" || value === "EXPENSE"
        ? value
        : undefined;

    setType(nextType);
    setCategoryId("");
    clearError("type");
    clearError("categoryId");
  }

  function applyValidationErrors(
    issues: readonly { path: PropertyKey[]; message: string }[]
  ) {
    const nextErrors: Record<string, string> = {};

    for (const issue of issues) {
      const field = String(issue.path[0] ?? "form");

      if (!nextErrors[field]) {
        nextErrors[field] = issue.message;
      }
    }

    setErrors(nextErrors);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!type) {
      setErrors({ type: "Escolha se o lançamento é uma receita ou despesa." });
      return;
    }

    if (props.mode === "create") {
      const result = createTransactionSchema.safeParse({
        type,
        amount,
        date,
        description,
        categoryId,
      });

      if (!result.success) {
        applyValidationErrors(result.error.issues);
        return;
      }

      setErrors({});
      props.onSubmit(result.data);
      return;
    }

    const result = updateTransactionSchema.safeParse({
      id: props.transaction.id,
      amount,
      date,
      description,
      categoryId,
    });

    if (!result.success) {
      applyValidationErrors(result.error.issues);
      return;
    }

    setErrors({});
    props.onSubmit(result.data);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {props.serverError && (
        <div
          role="alert"
          className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {props.serverError}
        </div>
      )}

      <div className="space-y-2">
        <Label htmlFor="transaction-type">
          Tipo de lançamento
        </Label>

        <Select
          value={type ?? UNSELECTED}
          onValueChange={handleTypeChange}
          disabled={isEditing}
        >
          <SelectTrigger
            id="transaction-type"
            className="w-full"
            aria-invalid={Boolean(errors.type)}
          >
            <SelectValue placeholder="Selecione o tipo" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={UNSELECTED}>
              Selecione o tipo
            </SelectItem>

            <SelectItem value="INCOME">
              Receita
            </SelectItem>

            <SelectItem value="EXPENSE">
              Despesa
            </SelectItem>
          </SelectContent>
        </Select>

        {errors.type && (
          <p className="text-sm text-destructive" role="alert">
            {errors.type}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="transaction-amount">
          Valor (R$)
        </Label>

        <Input
          id="transaction-amount"
          type="text"
          inputMode="decimal"
          placeholder="0,00"
          value={amount}
          onChange={(event) => {
            setAmount(sanitizeMoneyInput(event.target.value));
            clearError("amount");
          }}
          aria-invalid={Boolean(errors.amount)}
          aria-describedby={
            errors.amount ? "transaction-amount-error" : undefined
          }
        />

        {errors.amount && (
          <p
            id="transaction-amount-error"
            className="text-sm text-destructive"
            role="alert"
          >
            {errors.amount}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="transaction-date">
          Data
        </Label>

        <Input
          id="transaction-date"
          type="date"
          value={date}
          onChange={(event) => {
            setDate(event.target.value);
            clearError("date");
          }}
          aria-invalid={Boolean(errors.date)}
        />

        {errors.date && (
          <p className="text-sm text-destructive" role="alert">
            {errors.date}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="transaction-description">
          Descrição
        </Label>

        <Input
          id="transaction-description"
          type="text"
          placeholder="Ex.: Venda de produtos"
          maxLength={200}
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
            clearError("description");
          }}
          aria-invalid={Boolean(errors.description)}
        />

        <div className="flex justify-between gap-2">
          {errors.description ? (
            <p className="text-sm text-destructive" role="alert">
              {errors.description}
            </p>
          ) : (
            <span className="text-xs text-muted-foreground">
              Máximo de 200 caracteres.
            </span>
          )}

          <span className="text-xs text-muted-foreground tabular-nums">
            {description.length}/200
          </span>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="transaction-category">
          Categoria
        </Label>

        <Select
          value={categoryId || UNSELECTED}
          onValueChange={(value) => {
            setCategoryId(
              value === UNSELECTED ? "" : value
            );
            clearError("categoryId");
          }}
          disabled={!type}
        >
          <SelectTrigger
            id="transaction-category"
            className="w-full"
            aria-invalid={Boolean(errors.categoryId)}
          >
            <SelectValue placeholder="Selecione uma categoria" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={UNSELECTED}>
              Selecione uma categoria
            </SelectItem>

            {categoryOptions.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {errors.categoryId && (
          <p className="text-sm text-destructive" role="alert">
            {errors.categoryId}
          </p>
        )}

        {type && categoryOptions.length === 0 && (
          <p className="text-xs text-muted-foreground">
            Não existem categorias disponíveis para este tipo.
          </p>
        )}
      </div>

      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          disabled={props.isSubmitting}
          onClick={props.onCancel}
        >
          Cancelar
        </Button>

        <Button type="submit" disabled={props.isSubmitting}>
          {props.isSubmitting
            ? "Salvando..."
            : isEditing
              ? "Salvar alterações"
              : "Cadastrar lançamento"}
        </Button>
      </div>
    </form>
  );
}
