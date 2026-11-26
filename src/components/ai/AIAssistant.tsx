
import { useState, type FormEvent } from "react";

import type {
  ChatMessage,
  AIAssistantProps,
} from "../../types/ai.types.ts";

import { askGemini } from "../../services/ai/gemini.service.ts";

const suggestedQuestions = [
  "How many orders do we have?",
  "What is our total revenue?",
  "Which option is best-selling?",
  "Show payment method statistics.",
];

const createMessage = (
  role: ChatMessage["role"],
  content: string,
): ChatMessage => ({
  id: crypto.randomUUID(),
  role,
  content,
  createdAt: new Date().toISOString(),
});

const AIAssistant = ({ orders }: AIAssistantProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendMessage = async (value?: string) => {
    const trimmedMessage = (value ?? question).trim();

    if (!trimmedMessage || isLoading) return;

    const userMessage = createMessage("user", trimmedMessage);

    setMessages((previous) => [...previous, userMessage]);
    setQuestion("");
    setError(null);
    setIsLoading(true);

    try {
      const answer = await askGemini(trimmedMessage, orders);

      setMessages((previous) => [
        ...previous,
        createMessage("assistant", answer),
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "I'm having trouble responding right now. Please try again in a few moments.",
      );
    } finally {
      // Always unlock the input after success or failure.
      setIsLoading(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void handleSendMessage();
  };

  const handleClearChat = () => {
    if (isLoading) return;

    setMessages([]);
    setError(null);
    setQuestion("");
  };

  const handleRetry = () => {
    const lastUserMessage = [...messages]
      .reverse()
      .find((message) => message.role === "user");

    if (lastUserMessage) {
      void handleSendMessage(lastUserMessage.content);
    }
  };

  return (
    <>
      {/* Floating Button */}
      <button
        type="button"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label={isOpen ? "Close AI assistant" : "Open AI assistant"}
        className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-orange-500 text-white shadow-lg transition hover:bg-orange-600"
      >
        <span className="text-2xl">{isOpen ? "×" : "✦"}</span>
      </button>

      {isOpen && (
        <section
          aria-label="AI Assistant"
          className="fixed bottom-24 right-6 z-50 flex h-[min(600px,calc(100dvh-130px))] w-[min(380px,calc(100vw-32px))] flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-2xl"
        >
          {/* Header */}
          <header className="flex items-center justify-between bg-orange-500 px-4 py-4 text-white">
            <div>
              <h2 className="font-semibold">Smart Canteen AI</h2>
              <p className="mt-0.5 text-xs text-orange-100">
                Your order analytics assistant
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleClearChat}
                disabled={isLoading || messages.length === 0}
                className="rounded-lg px-2 py-1 text-sm hover:bg-orange-600 disabled:opacity-40"
              >
                Clear
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
                className="rounded-lg px-2 py-1 text-xl hover:bg-orange-600"
              >
                ×
              </button>
            </div>
          </header>

          {/* Conversation */}
          <div
            className="flex-1 space-y-4 overflow-y-auto bg-gray-50 p-4"
            aria-live="polite"
          >
            {messages.length === 0 && (
              <div className="space-y-4">
                <div className="rounded-xl border border-orange-100 bg-white p-4">
                  <p className="font-semibold text-gray-800">
                    Hello! How can I help you?
                  </p>
                  <p className="mt-1 text-sm text-gray-500">
                    Ask about orders, revenue, best-selling options and
                    payment statistics.
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-400">
                    Suggested questions
                  </p>

                  <div className="space-y-2">
                    {suggestedQuestions.map((item) => (
                      <button
                        key={item}
                        type="button"
                        disabled={isLoading}
                        onClick={() => void handleSendMessage(item)}
                        className="block w-full rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-left text-sm text-gray-700 transition hover:border-orange-300 hover:bg-orange-50 disabled:opacity-50"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Chat Messages */}
            {messages.map((message) => (
              <div
                key={message.id}
                className={`flex ${
                  message.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-sm ${
                    message.role === "user"
                      ? "rounded-br-sm bg-orange-500 text-white"
                      : "rounded-bl-sm border border-gray-200 bg-white text-gray-800"
                  }`}
                >
                  {message.content}
                </div>
              </div>
            ))}

            {/* Loading */}
            {isLoading && (
              <div
                role="status"
                aria-label="AI is thinking"
                className="flex justify-start"
              >
                <div className="rounded-2xl rounded-bl-sm border border-gray-200 bg-white px-4 py-3">
                  <div className="flex items-center gap-2">
                    <span className="h-2 w-2 animate-bounce rounded-full bg-orange-500 [animation-delay:-0.3s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-orange-500 [animation-delay:-0.15s]" />
                    <span className="h-2 w-2 animate-bounce rounded-full bg-orange-500" />
                    <span className="ml-1 text-xs text-gray-500">
                      Thinking...
                    </span>
                  </div>

                  <p className="mt-2 text-[11px] text-gray-400">
                    You can type your next question below.
                  </p>
                </div>
              </div>
            )}

            {/* Error */}
            {error && !isLoading && (
              <div
                role="alert"
                className="rounded-xl border border-red-200 bg-red-50 p-3"
              >
                <p className="text-sm font-semibold text-red-700">
                  Unable to get a response
                </p>

                <p className="mt-1 break-words text-xs leading-5 text-red-600">
                  {error}
                </p>

                <button
                  type="button"
                  onClick={handleRetry}
                  className="mt-2 text-xs font-semibold text-red-700 underline hover:text-red-900"
                >
                  Retry previous question
                </button>

                <p className="mt-2 text-xs text-gray-500">
                  You can also ask another question below.
                </p>
              </div>
            )}
          </div>

          {/* Message Input */}
          <form
            onSubmit={handleSubmit}
            className="border-t border-gray-200 bg-white p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !isLoading
                  ) {
                    event.preventDefault();
                    void handleSendMessage();
                  }
                }}
                placeholder="Ask about your orders..."
                rows={1}
                className="max-h-24 min-h-11 flex-1 resize-none rounded-xl border border-gray-200 px-3 py-3 text-sm text-gray-800 outline-none transition placeholder:text-gray-400 focus:border-orange-400 focus:ring-2 focus:ring-orange-100"
              />

              <button
                type="submit"
                disabled={!question.trim() || isLoading}
                aria-label="Send message"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-white transition hover:bg-orange-600 disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                {isLoading ? (
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <span className="text-lg">↑</span>
                )}
              </button>
            </div>

            <p className="mt-2 text-center text-[10px] text-gray-400">
              AI responses may occasionally be inaccurate.
            </p>
          </form>
        </section>
      )}
    </>
  );
};

export default AIAssistant;
