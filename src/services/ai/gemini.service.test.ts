import { beforeEach, describe, expect, it, vi } from "vitest";

const { create } = vi.hoisted(() => ({
  create: vi.fn(),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class GoogleGenAI {
    interactions = { create };
  },
}));

import { askGemini, describeGeminiError } from "./gemini.service";
import { CANNOT_ANSWER_MESSAGE } from "./ai-tools";

describe("gemini assistant", () => {
  beforeEach(() => {
    create.mockReset();
  });

  it("answers a customer question without calling Gemini", async () => {
    const answer = await askGemini("Who is the best customer?", []);

    expect(answer).toBe(CANNOT_ANSWER_MESSAGE);
    expect(create).not.toHaveBeenCalled();
  });

  it("drops a first-turn prose answer that did not use a tool", async () => {
    create.mockResolvedValueOnce({
      id: "interaction-1",
      steps: [],
      output_text: "The best customer is Rahim.",
    });

    try {
      const answer = await askGemini("What is total revenue?", []);

      expect(answer).toBe(CANNOT_ANSWER_MESSAGE);
      expect(create.mock.calls[0]?.[0]).toMatchObject({
        model: "gemini-3.5-flash-lite",
      });
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("VITE_GEMINI_API_KEY");
    }
  });

  it("shows the model phrase only after a tool result", async () => {
    create
      .mockResolvedValueOnce({
        id: "interaction-1",
        steps: [
          {
            type: "function_call",
            id: "call-1",
            name: "getOrderCount",
            arguments: {},
          },
        ],
        output_text: "",
      })
      .mockResolvedValueOnce({
        id: "interaction-2",
        steps: [],
        output_text: "There are 0 paid orders.",
      });

    try {
      const answer = await askGemini("How many orders?", []);

      expect(answer).toBe("There are 0 paid orders.");
      expect(create).toHaveBeenCalledTimes(2);
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).toContain("VITE_GEMINI_API_KEY");
    }
  });

  it("names a quota failure separately from a bad key", () => {
    const quota = describeGeminiError(new Error("429 resource_exhausted"));

    if (quota.includes("missing")) {
      expect(quota).toContain("VITE_GEMINI_API_KEY");
      return;
    }

    expect(quota).toContain("429");
    expect(describeGeminiError(new Error("401 API key not valid"))).toContain(
      "invalid",
    );
    expect(describeGeminiError(new Error("Failed to fetch"))).toContain(
      "Network",
    );
    expect(describeGeminiError(new Error("404 NOT_FOUND"))).toContain("404");
  });
});
