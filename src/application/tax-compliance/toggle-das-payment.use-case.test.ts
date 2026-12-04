import { describe, expect, it } from "vitest";
import { NotFoundError } from "../../domain/shared/errors/domain.error";
import { dasGuide } from "../testing/das-fixtures";
import { FixedClock } from "../testing/fixed-clock";
import { InMemoryDasGuideRepository } from "../testing/in-memory-das-guide.repository";
import { ToggleDasPaymentUseCase } from "./toggle-das-payment.use-case";

/*
 * g-oct: competência 10/2026, vence em 20/11/2026, já paga em 18/11.
 * g-nov: competência 11/2026, vence em 20/12/2026, ainda não paga.
 */
function setup(today = "2026-12-15") {
  const guides = new InMemoryDasGuideRepository();
  guides.seed(
    dasGuide("g-oct", 10, 2026, { paidOn: "2026-11-18" }),
    dasGuide("g-nov", 11, 2026),
  );
  const useCase = new ToggleDasPaymentUseCase(guides, new FixedClock(today));
  return { guides, useCase };
}

describe("ToggleDasPaymentUseCase", () => {
  describe("marcar como paga", () => {
    it("registra o pagamento com a data de hoje e devolve o DTO", async () => {
      const { guides, useCase } = setup("2026-12-15");

      const dto = await useCase.execute({ id: "g-nov", paid: true });

      expect(dto).toEqual({
        id: "g-nov",
        month: 11,
        year: 2026,
        amountCents: 7_000,
        dueDate: "2026-12-20",
        status: "PAID",
        paidOn: "2026-12-15",
      });
      const stored = await guides.findById("g-nov");
      expect(stored?.paidOn?.toISO()).toBe("2026-12-15");
    });

    it("não altera as outras guias", async () => {
      const { guides, useCase } = setup();

      await useCase.execute({ id: "g-nov", paid: true });

      const other = await guides.findById("g-oct");
      expect(other?.paidOn?.toISO()).toBe("2026-11-18");
    });

    it("uma guia vencida passa a PAID ao ser paga", async () => {
      const { guides, useCase } = setup("2026-12-30");
      // g-nov venceu em 20/12; hoje é 30/12.
      const before = await guides.findById("g-nov");
      expect(before?.isOverdueOn(new FixedClock("2026-12-30").today())).toBe(true);

      const dto = await useCase.execute({ id: "g-nov", paid: true });

      expect(dto.status).toBe("PAID");
    });
  });

  describe("desfazer o pagamento", () => {
    it("remove a data do pagamento e devolve a situação de hoje", async () => {
      const { guides, useCase } = setup("2026-12-15");

      const dto = await useCase.execute({ id: "g-oct", paid: false });

      expect(dto.paidOn).toBeNull();
      // Venceu em 20/11 e hoje é 15/12: ao desfazer o pagamento, fica vencida.
      expect(dto.status).toBe("OVERDUE");
      const stored = await guides.findById("g-oct");
      expect(stored?.isPaid()).toBe(false);
    });
  });

  describe("pedir o estado que a guia já tem", () => {
    it("pedir 'paga' para uma guia já paga mantém a data original e não dá erro", async () => {
      const { useCase } = setup("2026-12-15");

      const dto = await useCase.execute({ id: "g-oct", paid: true });

      expect(dto.status).toBe("PAID");
      expect(dto.paidOn).toBe("2026-11-18");
    });

    it("pedir 'não paga' para uma guia não paga não dá erro e ela continua pendente", async () => {
      const { guides, useCase } = setup("2026-12-15");

      const dto = await useCase.execute({ id: "g-nov", paid: false });

      expect(dto.status).toBe("PENDING");
      expect(dto.paidOn).toBeNull();
      expect((await guides.findById("g-nov"))?.isPaid()).toBe(false);
    });

    it("duas chamadas seguidas (duplo clique) mantêm a data da primeira", async () => {
      const { guides } = setup();
      const first = new ToggleDasPaymentUseCase(guides, new FixedClock("2026-12-15"));
      const second = new ToggleDasPaymentUseCase(guides, new FixedClock("2026-12-16"));

      await first.execute({ id: "g-nov", paid: true });
      const dto = await second.execute({ id: "g-nov", paid: true });

      expect(dto.paidOn).toBe("2026-12-15");
    });
  });

  describe("guia inexistente", () => {
    it("rejeita com NotFoundError", async () => {
      const { useCase } = setup();

      await expect(useCase.execute({ id: "nao-existe", paid: true })).rejects.toThrow(
        NotFoundError,
      );
    });
  });
});