
"use client";

import { useId } from "react";

import type { CategoryDto } from "@/application/financial/financial.dto";

import { Label } from "@/presentation/components/ui/label";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/presentation/components/ui/select";

type TransactionTypeFilter = CategoryDto["type"];

interface TransactionFiltersProps {
  month?: number;
  year?: number;
  type?: TransactionTypeFilter;
  categoryId?: string;
  categories: readonly CategoryDto[];
  availableYears: readonly number[];
  onMonthChange: (month: number | undefined) => void;
  onYearChange: (year: number | undefined) => void;
  onTypeChange: (type: TransactionTypeFilter | undefined) => void;
  onCategoryChange: (categoryId: string | undefined) => void;
}

const ALL_VALUE = "__all__";

const months = [
  { value: 1, label: "Janeiro" },
  { value: 2, label: "Fevereiro" },
  { value: 3, label: "Março" },
  { value: 4, label: "Abril" },
  { value: 5, label: "Maio" },
  { value: 6, label: "Junho" },
  { value: 7, label: "Julho" },
  { value: 8, label: "Agosto" },
  { value: 9, label: "Setembro" },
  { value: 10, label: "Outubro" },
  { value: 11, label: "Novembro" },
  { value: 12, label: "Dezembro" },
];

export function TransactionFilters({
  month,
  year,
  type,
  categoryId,
  categories,
  availableYears,
  onMonthChange,
  onYearChange,
  onTypeChange,
  onCategoryChange,
}: TransactionFiltersProps) {
  const id = useId();

  const filteredCategories = categories.filter(
    (category) => !type || category.type === type
  );

  function handleTypeChange(value: string) {
    const nextType: TransactionTypeFilter | undefined =
      value === "INCOME" || value === "EXPENSE"
        ? value
        : undefined;

    onTypeChange(nextType);
    onCategoryChange(undefined);
  }

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div className="space-y-2">
        <Label htmlFor={`${id}-month`}>Mês</Label>

        <Select
          value={month !== undefined ? String(month) : ALL_VALUE}
          onValueChange={(value) =>
            onMonthChange(value === ALL_VALUE ? undefined : Number(value))
          }
        >
          <SelectTrigger id={`${id}-month`} className="w-full">
            <SelectValue placeholder="Todos os meses" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL_VALUE}>Todos os meses</SelectItem>
            {months.map((item) => (
              <SelectItem key={item.value} value={String(item.value)}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${id}-year`}>Ano</Label>

        <Select
          value={year !== undefined ? String(year) : ALL_VALUE}
          onValueChange={(value) =>
            onYearChange(value === ALL_VALUE ? undefined : Number(value))
          }
        >
          <SelectTrigger id={`${id}-year`} className="w-full">
            <SelectValue placeholder="Todos os anos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL_VALUE}>Todos os anos</SelectItem>
            {availableYears.map((availableYear) => (
              <SelectItem
                key={availableYear}
                value={String(availableYear)}
              >
                {availableYear}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${id}-type`}>Tipo de lançamento</Label>

        <Select
          value={type ?? ALL_VALUE}
          onValueChange={handleTypeChange}
        >
          <SelectTrigger id={`${id}-type`} className="w-full">
            <SelectValue placeholder="Todos os tipos" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL_VALUE}>Todos os tipos</SelectItem>
            <SelectItem value="INCOME">Receitas</SelectItem>
            <SelectItem value="EXPENSE">Despesas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${id}-category`}>Categoria</Label>

        <Select
          value={categoryId ?? ALL_VALUE}
          onValueChange={(value) =>
            onCategoryChange(
              value === ALL_VALUE ? undefined : value
            )
          }
        >
          <SelectTrigger id={`${id}-category`} className="w-full">
            <SelectValue placeholder="Todas as categorias" />
          </SelectTrigger>

          <SelectContent>
            <SelectItem value={ALL_VALUE}>
              Todas as categorias
            </SelectItem>

            {filteredCategories.map((category) => (
              <SelectItem key={category.id} value={category.id}>
                {category.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
