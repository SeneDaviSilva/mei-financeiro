import { describe, expect, it } from "vitest";

import { getRequestOrigin } from "./request-origin";

describe("getRequestOrigin", () => {
  it("usa host e protocolo encaminhados pela Vercel", () => {
    const headers = new Headers({
      "x-forwarded-host": "mei-financ.vercel.app",
      "x-forwarded-proto": "https",
    });

    expect(getRequestOrigin(headers)).toBe("https://mei-financ.vercel.app");
  });

  it("usa http em localhost quando não há protocolo encaminhado", () => {
    const headers = new Headers({ host: "localhost:3000" });

    expect(getRequestOrigin(headers)).toBe("http://localhost:3000");
  });

  it("assume https para hosts públicos sem protocolo encaminhado", () => {
    const headers = new Headers({ host: "meu-mei.com.br" });

    expect(getRequestOrigin(headers)).toBe("https://meu-mei.com.br");
  });

  it("descarta hosts malformados e volta para localhost", () => {
    const headers = new Headers({
      "x-forwarded-host": "evil.com/path?x=1",
      "x-forwarded-proto": "javascript",
    });

    expect(getRequestOrigin(headers)).toBe("http://localhost:3000");
  });
});
