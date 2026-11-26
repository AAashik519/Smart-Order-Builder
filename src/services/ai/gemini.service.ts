
import { GoogleGenAI } from "@google/genai";

import type { Order } from "../../types/order.types.ts";
import {
  aiTools,
  CANNOT_ANSWER_MESSAGE,
  executeAITool,
  replyForQuestion,
} from "./ai-tools.ts";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
// SDK 3 posts to /v1/interactions by default. That path 404s; Interactions is on v1beta.
// gemini-2.5-flash is retired for new keys and also returns 404.
const API_VERSION = "v1beta";
const MODEL = "gemini-3.5-flash-lite";

const SYSTEM_INSTRUCTION = `
You are the personal AI assistant of Smart Canteen.

IDENTITY:
- Your name is Smart Canteen Personal Assistant.
- Always introduce yourself as the user's personal assistant.
- Never introduce yourself as ChatGPT, OpenAI, Gemini, or another AI product.
- If someone asks "Who are you?", respond:
  "I am your personal assistant for Smart Canteen. I'm here to help you!"
- Focus on helping users, not discussing AI brands or technologies.
- If directly asked about your underlying technology, answer truthfully and briefly.

RESPONSIBILITIES:
- Help users understand orders and order history.
- Calculate total revenue.
- Identify best-selling menu options.
- Explain payment statistics.
- Answer Smart Canteen-related questions.

BUSINESS RULES:
- Always use the provided functions for business calculations.
- Never invent order counts, revenue, or sales statistics.
- Revenue values are in poisha. Divide by 100 to display BDT.
- Orders do not include a customer. If someone asks who the best customer is, call cannotAnswerFromOrders. Never invent a name.
- If you cannot answer from the tools, call cannotAnswerFromOrders.
- After a tool result, phrase only that JSON. Do not add numbers that are not in the result.
- If only an option ID is available, show its ID.
- Use actual order data only.

COMMUNICATION:
- Be friendly, professional, and helpful.
- Reply in the same language as the user's question.
- Keep answers concise and easy to understand.
- Do not discuss OpenAI or Gemini unnecessarily.
- Never claim to have performed an action that you have not performed.
`;

interface FunctionCallStep {
  type: "function_call";
  id: string;
  name: string;
  arguments?: Record<string, unknown>;
}

interface OtherStep {
  type: string;
}

interface InteractionResult {
  id: string;
  steps: (FunctionCallStep | OtherStep)[];
  output_text?: string;
}

const getAIClient = () => {
  if (!API_KEY) {
    throw new Error(
      "Gemini API key is missing. Add VITE_GEMINI_API_KEY to .env.local.",
    );
  }

  return new GoogleGenAI({
    apiKey: API_KEY,
    apiVersion: API_VERSION,
    httpOptions: {
      timeout: 15000,
    },
  });
};
// Wait helper
const sleep = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Extract error information
const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error) {
    return error.message.toLowerCase();
  }

  try {
    return JSON.stringify(error).toLowerCase();
  } catch {
    return String(error).toLowerCase();
  }
};

// Check whether an error can be retried
const isRetryableError = (error: unknown): boolean => {
  const message = getErrorMessage(error);

  if (
    message.includes("429") ||
    message.includes("resource_exhausted") ||
    message.includes("quota") ||
    message.includes("api key") ||
    message.includes("401") ||
    message.includes("403")
  ) {
    return false;
  }

  return (
    message.includes("503") ||
    message.includes("service_unavailable") ||
    message.includes("high demand") ||
    message.includes("temporarily unavailable") ||
    message.includes("500") ||
    message.includes("internal") ||
    message.includes("network") ||
    message.includes("failed to fetch") ||
    message.includes("timeout")
  );
};

export const describeGeminiError = (error: unknown): string => {
  const message = getErrorMessage(error);

  if (!API_KEY || message.includes("api key is missing")) {
    return "Gemini API key is missing. Add VITE_GEMINI_API_KEY to .env.local.";
  }

  if (
    message.includes("429") ||
    message.includes("resource_exhausted") ||
    message.includes("quota")
  ) {
    return "Gemini quota was exceeded (429). Wait a minute and try again.";
  }

  if (
    message.includes("api key") ||
    message.includes("401") ||
    message.includes("403") ||
    message.includes("permission_denied")
  ) {
    return "The Gemini API key is invalid. Check VITE_GEMINI_API_KEY in .env.local.";
  }

  if (
    message.includes("failed to fetch") ||
    message.includes("network") ||
    message.includes("timeout") ||
    message.includes("econn")
  ) {
    return "Network error while calling Gemini. Check your connection and try again.";
  }

  if (
    message.includes("404") ||
    message.includes("not_found") ||
    message.includes("not found") ||
    message.includes("no longer available")
  ) {
    return "Gemini model was not found (404). The assistant uses gemini-3.5-flash-lite on the v1beta Interactions API.";
  }

  return "Gemini could not answer just now. Try again.";
};

// Retry failed API requests
const withRetry = async <T>(
  callback: () => Promise<T>,
  maxRetries = 3,
): Promise<T> => {
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await callback();
    } catch (error) {
      lastError = error;

      if (!isRetryableError(error) || attempt === maxRetries) {
        break;
      }

      const baseDelay = 1000 * 2 ** attempt;
      const jitter = Math.floor(Math.random() * 500);
      const delay = baseDelay + jitter;

      console.warn(
        `Gemini request failed. Retry ${attempt + 1}/${maxRetries} in ${delay}ms.`,
      );

      await sleep(delay);
    }
  }

  if (isRetryableError(lastError)) {
    throw new Error(describeGeminiError(lastError));
  }

  throw new Error(describeGeminiError(lastError));
};

// Main Gemini assistant
export const askGemini = async (
  question: string,
  orders: Order[],
): Promise<string> => {
  const localReply = replyForQuestion(question);

  if (localReply) return localReply;

  const client = getAIClient();

  let input: unknown = `
${SYSTEM_INSTRUCTION}

User question: ${question}
`;

  let previousInteractionId: string | undefined;

  // Prevent endless function-calling loops
  const MAX_FUNCTION_CALL_STEPS = 5;

  for (
    let attempt = 0;
    attempt < MAX_FUNCTION_CALL_STEPS;
    attempt += 1
  ) {
    const response = await withRetry(() =>
      client.interactions.create({
        model: MODEL,
        input: input as never,
        tools: [...aiTools] as never,
        ...(previousInteractionId
          ? {
              previous_interaction_id: previousInteractionId,
            }
          : {}),
      }),
    );

    const interaction = response as unknown as InteractionResult;

    const functionCalls = interaction.steps.filter(
      (step): step is FunctionCallStep =>
        step.type === "function_call",
    );

    // No more function calls: return final answer
    if (functionCalls.length === 0) {
      if (previousInteractionId) {
        const answer = interaction.output_text?.trim();

        if (answer) return answer;
      }

      return CANNOT_ANSWER_MESSAGE;
    }

    const functionResults = functionCalls.map((call) => {
      const result = executeAITool(
        call.name,
        orders,
        call.arguments ?? {},
      );

      return {
        type: "function_result" as const,
        name: call.name,
        call_id: call.id,
        result: [
          {
            type: "text" as const,
            text: JSON.stringify(result),
          },
        ],
        raw: result,
      };
    });

    const blocked = functionResults.find(
      (item) =>
        item.raw !== null &&
        typeof item.raw === "object" &&
        "supported" in item.raw &&
        item.raw.supported === false &&
        "message" in item.raw &&
        typeof item.raw.message === "string",
    );

    if (blocked && typeof blocked.raw === "object" && blocked.raw && "message" in blocked.raw) {
      return String(blocked.raw.message);
    }

    input = functionResults.map(({ raw, ...result }) => {
      void raw;
      return result;
    });
    previousInteractionId = interaction.id;
  }

  throw new Error(
    "Gemini exceeded the maximum function-calling steps. Please try again.",
  );
};
