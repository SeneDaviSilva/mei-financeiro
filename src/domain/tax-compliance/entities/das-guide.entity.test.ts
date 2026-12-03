import { describe, expect, it } from "vitest";
import {
  BusinessRuleViolationError,
  InvalidValueError,
} from "../../shared/errors/domain.error";
import { CalendarDate } from "../../shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../shared/value-objects/competence-period.vo";
import { Money } from "../../shared/value-objects/money.vo";
import { DasGuide } from "./das-guide.entity";

// Competência 11/2026: o vencimento padrão é 20/12/2026.
const competence = CompetencePeriod.of(11, 2026);
const amount = Money.fromCents(7_000);

function buildGuide(): DasGuide {
  return DasGuide.create({ competence, amount });
}

describe("DasGuide", () => {
  describe("create", () => {
    it("cria uma guia pendente com id gerado e vencimento padrão", () => {
      const guide = buildGuide();
      expect(guide.id).not.toBe("");
      expect(guide.competence.equals(competence)).toBe(true);
      expect(guide.amount.toCents()).toBe(7_000);
      expect(guide.dueDate.toISO()).toBe("2026-12-20");
      expect(guide.paidOn).toBeNull();
      expect(guide.isPaid()).toBe(false);
    });

    it("rejeita valor zero ou negativo", () => {
      expect(() => DasGuide.create({ competence, amount: Money.zero() })).toThrow(
        InvalidValueError,
      );
      expect(() => DasGuide.create({ competence, amount: Money.fromCents(-1) })).toThrow(
        InvalidValueError,
      );
    });
  });

  describe("defaultDueDate", () => {
    it.each([
      [1, 2026, "2026-02-20"],
      [11, 2026, "2026-12-20"],
      [12, 2026, "2027-01-20"],
    ])("competência %s/%s vence em %s", (month, year, expectedISO) => {
      expect(DasGuide.defaultDueDate(CompetencePeriod.of(month, year)).toISO()).toBe(expectedISO);
    });
  });

  describe("statusOn", () => {
    it("está pendente antes do vencimento e no próprio dia do vencimento", () => {
      const guide = buildGuide();
      expect(guide.statusOn(CalendarDate.of(2026, 12, 1))).toBe("PENDING");
      expect(guide.statusOn(CalendarDate.of(2026, 12, 20))).toBe("PENDING");
      expect(guide.isOverdueOn(CalendarDate.of(2026, 12, 20))).toBe(false);
    });

    it("está vencida a partir do dia seguinte ao vencimento", () => {
      const guide = buildGuide();
      expect(guide.statusOn(CalendarDate.of(2026, 12, 21))).toBe("OVERDUE");
      expect(guide.isOverdueOn(CalendarDate.of(2026, 12, 21))).toBe(true);
    });

    it("guia paga é sempre PAID, mesmo se paga depois do vencimento", () => {
      const guide = buildGuide();
      guide.markAsPaid(CalendarDate.of(2026, 12, 30));
      expect(guide.statusOn(CalendarDate.of(2027, 1, 10))).toBe("PAID");
      expect(guide.isOverdueOn(CalendarDate.of(2027, 1, 10))).toBe(false);
    });
  });

  describe("markAsPaid e markAsUnpaid", () => {
    it("registra a data do pagamento", () => {
      const guide = buildGuide();
      guide.markAsPaid(CalendarDate.of(2026, 12, 18));
      expect(guide.isPaid()).toBe(true);
      expect(guide.paidOn?.toISO()).toBe("2026-12-18");
    });

    it("rejeita pagar uma guia já paga e mantém a primeira data", () => {
      const guide = buildGuide();
      guide.markAsPaid(CalendarDate.of(2026, 12, 18));
      expect(() => guide.markAsPaid(CalendarDate.of(2026, 12, 19))).toThrow(
        BusinessRuleViolationError,
      );
      expect(guide.paidOn?.toISO()).toBe("2026-12-18");
    });

    it("desfaz o pagamento", () => {
      const guide = buildGuide();
      guide.markAsPaid(CalendarDate.of(2026, 12, 18));
      guide.markAsUnpaid();
      expect(guide.isPaid()).toBe(false);
      expect(guide.paidOn).toBeNull();
    });

    it("rejeita desfazer o pagamento de uma guia não paga", () => {
      expect(() => buildGuide().markAsUnpaid()).toThrow(BusinessRuleViolationError);
    });
  });

  describe("updateAmount", () => {
    it("troca o valor de uma guia não paga", () => {
      const guide = buildGuide();
      guide.updateAmount(Money.fromCents(8_000));
      expect(guide.amount.toCents()).toBe(8_000);
    });

    it("rejeita valor zero e mantém o anterior", () => {
      const guide = buildGuide();
      expect(() => guide.updateAmount(Money.zero())).toThrow(InvalidValueError);
      expect(guide.amount.toCents()).toBe(7_000);
    });

    it("rejeita alterar o valor de uma guia paga", () => {
      const guide = buildGuide();
      guide.markAsPaid(CalendarDate.of(2026, 12, 18));
      expect(() => guide.updateAmount(Money.fromCents(8_000))).toThrow(BusinessRuleViolationError);
      expect(guide.amount.toCents()).toBe(7_000);
    });

    it("volta a aceitar a alteração depois de desfazer o pagamento", () => {
      const guide = buildGuide();
      guide.markAsPaid(CalendarDate.of(2026, 12, 18));
      guide.markAsUnpaid();
      expect(() => guide.updateAmount(Money.fromCents(8_000))).not.toThrow();
    });
  });

  describe("restore", () => {
    const dueDate = CalendarDate.of(2026, 12, 20);

    it("reconstrói uma guia pendente", () => {
      const guide = DasGuide.restore({ id: "das-1", competence, amount, dueDate, paidOn: null });
      expect(guide.id).toBe("das-1");
      expect(guide.isPaid()).toBe(false);
      expect(guide.dueDate.toISO()).toBe("2026-12-20");
    });

    it("reconstrói uma guia já paga", () => {
      const paidOn = CalendarDate.of(2026, 12, 15);
      const guide = DasGuide.restore({ id: "das-1", competence, amount, dueDate, paidOn });
      expect(guide.isPaid()).toBe(true);
      expect(guide.paidOn?.toISO()).toBe("2026-12-15");
    });

    it("revalida os invariantes de dados persistidos", () => {
      expect(() =>
        DasGuide.restore({ id: "   ", competence, amount, dueDate, paidOn: null }),
      ).toThrow(InvalidValueError);
      expect(() =>
        DasGuide.restore({ id: "das-1", competence, amount: Money.zero(), dueDate, paidOn: null }),
      ).toThrow(InvalidValueError);
    });
  });

  describe("equals", () => {
    it("compara pelo id", () => {
      const dueDate = CalendarDate.of(2026, 12, 20);
      const a = DasGuide.restore({ id: "das-1", competence, amount, dueDate, paidOn: null });
      const sameId = DasGuide.restore({
        id: "das-1",
        competence: CompetencePeriod.of(1, 2026),
        amount,
        dueDate,
        paidOn: null,
      });
      const otherId = DasGuide.restore({ id: "das-2", competence, amount, dueDate, paidOn: null });
      expect(a.equals(sameId)).toBe(true);
      expect(a.equals(otherId)).toBe(false);
    });
  });
});