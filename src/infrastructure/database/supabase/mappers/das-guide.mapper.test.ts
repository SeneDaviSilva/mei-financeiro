import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../../../domain/shared/errors/domain.error";
import { CompetencePeriod } from "../../../../domain/shared/value-objects/competence-period.vo";
import {
  toDasGuide,
  toDasGuideInsertRow,
  toDasGuideUpdateRow,
  type DasGuideRow,
} from "./das-guide.mapper";

const pendingRow: DasGuideRow = {
  id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  competence_month: 11,
  competence_year: 2026,
  amount_cents: 7_000,
  due_date: "2026-12-20",
  paid_on: null,
};

const paidRow: DasGuideRow = { ...pendingRow, paid_on: "2026-12-18" };

describe("toDasGuide", () => {
  it("converte uma guia pendente", () => {
    const guide = toDasGuide(pendingRow);
    expect(guide.id).toBe(pendingRow.id);
    expect(guide.competence.equals(CompetencePeriod.of(11, 2026))).toBe(true);
    expect(guide.amount.toCents()).toBe(7_000);
    expect(guide.dueDate.toISO()).toBe("2026-12-20");
    expect(guide.paidOn).toBeNull();
    expect(guide.isPaid()).toBe(false);
  });

  it("converte uma guia paga", () => {
    const guide = toDasGuide(paidRow);
    expect(guide.isPaid()).toBe(true);
    expect(guide.paidOn?.toISO()).toBe("2026-12-18");
  });

  it("aceita os números como texto", () => {
    const guide = toDasGuide({
      ...pendingRow,
      competence_month: "11",
      competence_year: "2026",
      amount_cents: "7000",
    });
    expect(guide.competence.equals(CompetencePeriod.of(11, 2026))).toBe(true);
    expect(guide.amount.toCents()).toBe(7_000);
  });

  it.each([
    ["mês inválido", { competence_month: 13 }],
    ["ano inválido", { competence_year: 1899 }],
    ["valor zero", { amount_cents: 0 }],
    ["vencimento inexistente", { due_date: "2026-02-30" }],
    ["data de pagamento inválida", { paid_on: "18/12/2026" }],
  ] as [string, Partial<DasGuideRow>][])("rejeita %s", (_name, override) => {
    expect(() => toDasGuide({ ...pendingRow, ...override })).toThrow(InvalidValueError);
  });
});

describe("toDasGuideInsertRow", () => {
  it("devolve todos os campos de uma guia pendente, sem user_id", () => {
    expect(toDasGuideInsertRow(toDasGuide(pendingRow))).toEqual(pendingRow);
  });

  it("devolve todos os campos de uma guia paga", () => {
    expect(toDasGuideInsertRow(toDasGuide(paidRow))).toEqual(paidRow);
  });
});

describe("toDasGuideUpdateRow", () => {
  it("devolve só o valor e a data do pagamento (nula se pendente)", () => {
    expect(toDasGuideUpdateRow(toDasGuide(pendingRow))).toEqual({
      amount_cents: 7_000,
      paid_on: null,
    });
  });

  it("devolve a data do pagamento de uma guia paga", () => {
    expect(toDasGuideUpdateRow(toDasGuide(paidRow))).toEqual({
      amount_cents: 7_000,
      paid_on: "2026-12-18",
    });
  });

  it("acompanha o pagamento feito na entidade", () => {
    const guide = toDasGuide(pendingRow);
    guide.markAsPaid(toDasGuide(paidRow).paidOn!);
    expect(toDasGuideUpdateRow(guide).paid_on).toBe("2026-12-18");
  });
});