
import { describe, expect, it } from "vitest";

import {
  calculateServerTimeOffset,
  getServerNow,
  getServerNowISO,
} from "./server-clock";

describe("server clock", () => {
  const clientTime = new Date(
    "2026-11-25T04:00:00.000Z"
  ).getTime();

  const serverTime = "2026-11-25T04:01:30.000Z";

  it("should calculate server clock offset correctly", () => {
    const offset = calculateServerTimeOffset(
      serverTime,
      clientTime
    );

    expect(offset).toBe(90_000);
  });

  it("should support a server clock behind client clock", () => {
    const offset = calculateServerTimeOffset(
      "2026-11-25T03:59:00.000Z",
      clientTime
    );

    expect(offset).toBe(-60_000);
  });

  it("should calculate current server time", () => {
    const offset = calculateServerTimeOffset(
      serverTime,
      clientTime
    );

    expect(getServerNow(offset, clientTime)).toBe(
      new Date(serverTime).getTime()
    );
  });

  it("should return server time as ISO string", () => {
    const offset = calculateServerTimeOffset(
      serverTime,
      clientTime
    );

    expect(getServerNowISO(offset, clientTime)).toBe(
      serverTime
    );
  });

  it("should reject invalid server time", () => {
    expect(() =>
      calculateServerTimeOffset("invalid-time", clientTime)
    ).toThrow("Invalid server time.");
  });
});
