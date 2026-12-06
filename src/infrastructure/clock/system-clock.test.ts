import { describe, expect, it } from "vitest";
import { InvalidValueError } from "../../domain/shared/errors/domain.error";
import { CalendarDate } from "../../domain/shared/value-objects/calendar-date.vo";
import { SystemClock } from "./system-clock";

describe("SystemClock", () => {
  it.each([
    ["2026-12-31T02:30:00.000Z", "2026-12-30", "23:30 em São Paulo, embora já dia 31 em UTC"],
    ["2027-01-01T01:59:59.000Z", "2026-12-31", "22:59:59 em São Paulo, véspera da virada do ano"],
    ["2027-01-01T03:00:00.000Z", "2027-01-01", "00:00 em São Paulo"],
    ["2028-02-29T15:00:00.000Z", "2028-02-29", "ano bissexto"],
  ])("converte %s para %s em America/Sao_Paulo (%s)", (utcIso, expectedIso) => {
    const clock = new SystemClock(() => new Date(utcIso));

    const today = clock.today();

    expect(today).toBeInstanceOf(CalendarDate);
    expect(today.toISO()).toBe(expectedIso);
  });

  it("consulta o provedor de instante a cada chamada de today()", () => {
    let current = new Date("2026-12-31T02:30:00.000Z");
    const clock = new SystemClock(() => current);

    expect(clock.today().toISO()).toBe("2026-12-30");

    current = new Date("2027-01-01T03:00:00.000Z");

    expect(clock.today().toISO()).toBe("2027-01-01");
  });

  it("lança InvalidValueError quando o instante é NaN", () => {
    const clock = new SystemClock(() => new Date(Number.NaN));

    expect(() => clock.today()).toThrow(InvalidValueError);
  });
});