import { describe, expect, it } from "vitest";
import {
  getSupabaseCookieOptions,
  SESSION_MAX_AGE_SECONDS,
} from "./cookie-options";

describe("getSupabaseCookieOptions", () => {
  it("ativa HttpOnly, SameSite=lax e maxAge de 7 dias em desenvolvimento", () => {
    expect(getSupabaseCookieOptions(false)).toEqual({
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: false,
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
    expect(SESSION_MAX_AGE_SECONDS).toBe(604_800);
  });

  it("ativa flag Secure em ambiente de produção", () => {
    expect(getSupabaseCookieOptions(true)).toEqual({
      path: "/",
      sameSite: "lax",
      httpOnly: true,
      secure: true,
      maxAge: SESSION_MAX_AGE_SECONDS,
    });
  });
});
