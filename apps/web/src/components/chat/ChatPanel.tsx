"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";

import { Icon } from "@/components/ui/Icon";
import { ToolStatus } from "./ToolStatus";
import type { ToolStatusState } from "./ToolStatus";
import { useAuth } from "@/components/providers/AuthProvider";
import { useCart } from "@/components/providers/CartProvider";
import { streamAgentMessage } from "@/services/agent";
import type { AgentEvent } from "@/types/api";

type Message = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

const suggestions = [
  "Find vegetarian food near me",
  "Discover Jain-friendly restaurants",
  "Find South Indian food under ₹300",
  "Suggest something for dinner",
  "Find restaurants in Chennai",
  "Show my current cart"
];

export function ChatPanel({
  onOpenCart
}: {
  onOpenCart: () => void;
}) {
  const { token } = useAuth();
  const { refresh } = useCart();
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [toolStatus, setToolStatus] =
    useState<ToolStatusState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored =
      window.localStorage.getItem(
        "twiggy-genie-conversation"
      );

    if (stored) {
      try {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setMessages(JSON.parse(stored));
      } catch {
        window.localStorage.removeItem(
          "twiggy-genie-conversation"
        );
      }
    }
  }, []);

  useEffect(() => {
    window.localStorage.setItem(
      "twiggy-genie-conversation",
      JSON.stringify(messages)
    );
  }, [messages]);

  useEffect(() => {
    endRef.current?.scrollIntoView({
      behavior: "smooth"
    });
  }, [messages, toolStatus]);

  const assistantMessage = useMemo(
    () =>
      messages.findLast(
        (message) => message.role === "assistant"
      ),
    [messages]
  );

  const send = async (text: string) => {
    const trimmed = text.trim();

    if (!trimmed || !token || streaming) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      text: trimmed
    };
    const assistantId = crypto.randomUUID();

    setMessages((current) => [
      ...current,
      userMessage,
      {
        id: assistantId,
        role: "assistant",
        text: ""
      }
    ]);
    setInput("");
    setError(null);
    setStreaming(true);
    setToolStatus(null);

    try {
      await streamAgentMessage(
        token,
        trimmed,
        (event: AgentEvent) => {
          if (event.type === "text") {
            setMessages((current) =>
              current.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      text:
                        message.text + event.text
                    }
                  : message
              )
            );
          }

          if (event.type === "status") {
            setToolStatus({
              status: event.status,
              tool: event.tool,
              message: event.message
            });

            if (
              event.status === "succeeded" &&
              [
                "add_to_cart",
                "view_cart",
                "preview_order",
                "place_order",
                "cancel_order"
              ].includes(event.tool)
            ) {
              void refresh();
            }
          }

          if (event.type === "error") {
            setError(event.message);
          }
        }
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Unable to reach Twiggy Genie"
      );
    } finally {
      setStreaming(false);
      setToolStatus(null);
    }
  };

  const clearConversation = () => {
    setMessages([]);
    window.localStorage.removeItem(
      "twiggy-genie-conversation"
    );
  };

  return (
    <section className="chat-panel">
      <header className="chat-header">
        <div>
          <span className="eyebrow">AI food concierge</span>
          <h1>What are you craving?</h1>
        </div>
        <div className="chat-actions">
          <button
            className="icon-button mobile-cart-button"
            onClick={onOpenCart}
            aria-label="Open cart"
          >
            <Icon name="cart" />
          </button>
          {messages.length > 0 && (
            <button
              className="button button-quiet"
              onClick={clearConversation}
            >
              New chat
            </button>
          )}
        </div>
      </header>

      <div className="chat-scroll">
        {messages.length === 0 ? (
          <div className="welcome">
            <div className="welcome-mark">
              <Icon name="spark" size={28} />
            </div>
            <span className="eyebrow">Good food, thoughtfully found</span>
            <h2>
              Tell me what sounds good.
            </h2>
            <p>
              I can discover restaurants, explore menus,
              build your cart and guide you through checkout.
            </p>
            <div className="suggestion-grid">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  onClick={() => void send(suggestion)}
                >
                  <Icon name="spark" size={16} />
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((message) => (
              <div
                key={message.id}
                className={`message message-${message.role}`}
              >
                {message.role === "assistant" && (
                  <span className="message-avatar">
                    <Icon name="spark" size={16} />
                  </span>
                )}
                <div className="message-bubble">
                  {message.text ||
                    (streaming ? "Thinking…" : "")}
                </div>
              </div>
            ))}

            {toolStatus && (
              <ToolStatus status={toolStatus} />
            )}

            {error && (
              <div className="chat-error">
                <Icon name="alert" size={17} />
                {error}
              </div>
            )}

            <div ref={endRef} />
          </div>
        )}
      </div>

      <form
        className="chat-composer"
        onSubmit={(event) => {
          event.preventDefault();
          void send(input);
        }}
      >
        <textarea
          value={input}
          onChange={(event) =>
            setInput(event.target.value)
          }
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey
            ) {
              event.preventDefault();
              void send(input);
            }
          }}
          placeholder="Ask for something delicious…"
          rows={1}
          aria-label="Message Twiggy Genie"
        />
        <button
          type="submit"
          className="send-button"
          disabled={!input.trim() || streaming}
          aria-label="Send message"
        >
          <Icon name="send" size={19} />
        </button>
      </form>

      {assistantMessage && (
        <span className="chat-footnote">
          Genie uses verified backend data and never places an order without confirmation.
        </span>
      )}
    </section>
  );
}
