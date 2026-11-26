
import { afterEach, describe, expect, it, vi } from "vitest";
import { getOrders } from "./order.service";

describe("order.service", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const mockApiResponse = {
    success: true,
    data: {
      orders: [],
      total: 0,
    },
    serverTime: "2026-11-25T10:00:00.000Z",
  };

  it("should fetch orders from the API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockApiResponse), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    await getOrders();

    expect(fetchMock).toHaveBeenCalledWith("/api/orders");
  });

  it("should return normalized order data from the API response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mockApiResponse), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    vi.stubGlobal("fetch", fetchMock);

    const result = await getOrders();

    expect(result).toEqual({
      orders: [],
      total: 0,
      serverTime: mockApiResponse.serverTime,
    });
  });

  it("should throw the API error message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          message: "Unable to fetch orders.",
        }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(getOrders()).rejects.toThrow(
      "Unable to fetch orders.",
    );
  });

  it("should use a fallback message when the error response has no message", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ error: "Internal Server Error" }),
        {
          status: 500,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(getOrders()).rejects.toThrow(
      "Failed to fetch orders.",
    );
  });

  it("should reject an unsuccessful API response", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          success: false,
          data: null,
          message: "Order history unavailable.",
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    vi.stubGlobal("fetch", fetchMock);

    await expect(getOrders()).rejects.toThrow(
      "Order history unavailable.",
    );
  });

  it("should propagate network errors", async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValue(new Error("Network connection failed"));

    vi.stubGlobal("fetch", fetchMock);

    await expect(getOrders()).rejects.toThrow(
      "Network connection failed",
    );
  });
});
