import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToggleDasPaymentUseCase } from "../../application/tax-compliance/toggle-das-payment.use-case";
import { FixedClock } from "../../application/testing/fixed-clock";
import { InMemoryDasGuideRepository } from "../../application/testing/in-memory-das-guide.repository";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { CompetencePeriod } from "../../domain/shared/value-objects/competence-period.vo";
import { Money } from "../../domain/shared/value-objects/money.vo";
import { DasGuide } from "../../domain/tax-compliance/entities/das-guide.entity";

const { requireAuthMock, revalidatePathMock, makeUseCasesMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  makeUseCasesMock: vi.fn(),
}));

vi.mock("next/cache", () => ({
  revalidatePath: revalidatePathMock,
}));

vi.mock("../../infrastructure/auth/require-auth", () => ({
  requireAuth: requireAuthMock,
}));

vi.mock("../../infrastructure/factories/make-use-cases", () => ({
  makeUseCases: makeUseCasesMock,
}));

import { toggleDasPaymentAction } from "./das";

const GUIDE_ID = "44444444-4444-4444-8444-444444444444";

describe("das Server Actions", () => {
  let dasRepo: InMemoryDasGuideRepository;

  beforeEach(() => {
    requireAuthMock.mockReset();
    requireAuthMock.mockResolvedValue("user-123");
    revalidatePathMock.mockClear();

    const guide = DasGuide.restore({
      id: GUIDE_ID,
      competence: CompetencePeriod.of(5, 2026),
      amount: Money.fromCents(7500),
      dueDate: CalendarDate.fromISO("2026-06-20"),
      paidOn: null,
    });

    dasRepo = new InMemoryDasGuideRepository();
    dasRepo.seed(guide);

    makeUseCasesMock.mockReset();
    makeUseCasesMock.mockResolvedValue({
      toggleDasPayment: new ToggleDasPaymentUseCase(
        dasRepo,
        new FixedClock("2026-06-15"),
      ),
    });
  });

  it("bloqueia alteração quando usuário não está autenticado", async () => {
    requireAuthMock.mockRejectedValue(new Error("NEXT_REDIRECT:/login"));

    await expect(
      toggleDasPaymentAction({ id: GUIDE_ID, paid: true }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
  });

  it("marca e desmarca pagamento da guia e revalida /das", async () => {
    const markPaid = await toggleDasPaymentAction({ id: GUIDE_ID, paid: true });
    expect(markPaid.ok).toBe(true);
    if (!markPaid.ok) return;
    expect(markPaid.data.status).toBe("PAID");
    expect(markPaid.data.paidOn).toBe("2026-06-15");
    expect(revalidatePathMock).toHaveBeenCalledWith("/das");

    const unmark = await toggleDasPaymentAction({ id: GUIDE_ID, paid: false });
    expect(unmark.ok).toBe(true);
    if (!unmark.ok) return;
    expect(unmark.data.status).toBe("PENDING");
    expect(unmark.data.paidOn).toBeNull();
  });

  it("retorna erro amigável para guia inexistente ou payload inválido", async () => {
    const invalid = await toggleDasPaymentAction({ id: "nao-uuid", paid: true });
    expect(invalid.ok).toBe(false);
    expect(makeUseCasesMock).not.toHaveBeenCalled();

    const missing = await toggleDasPaymentAction({
      id: "55555555-5555-4555-8555-555555555555",
      paid: true,
    });
    expect(missing.ok).toBe(false);
    if (missing.ok) return;
    expect(missing.code).toBe("NOT_FOUND");
  });
});
