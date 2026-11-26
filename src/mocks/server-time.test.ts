
import { describe, expect, it } from "vitest";

import {
  MOCK_SERVER_CLOCK_OFFSET,
  getMockServerTime,
} from "./server-time";

describe("mock server time", () => {
  const clientTime = new Date(
    "2026-11-25T04:00:00.000Z"
  ).getTime();

  it("should return server time 90 seconds ahead", () => {
    const serverTime = getMockServerTime(clientTime);

    expect(new Date(serverTime).getTime()).toBe(
      clientTime + 90_000
    );
  });

  it("should return a valid ISO timestamp", () => {
    const serverTime = getMockServerTime(clientTime);

    expect(serverTime).toBe(
      "2026-11-25T04:01:30.000Z"
    );
  });

  it("should use the configured clock offset", () => {
    expect(MOCK_SERVER_CLOCK_OFFSET).toBe(90_000);
  });

  it("should use current time when no argument is provided", () => {
    const before = Date.now();
    const serverTime = getMockServerTime();
    const after = Date.now();

    const timestamp = new Date(serverTime).getTime();

    expect(timestamp).toBeGreaterThanOrEqual(
      before + MOCK_SERVER_CLOCK_OFFSET
    );

    expect(timestamp).toBeLessThanOrEqual(
      after + MOCK_SERVER_CLOCK_OFFSET
    );
  });
});
