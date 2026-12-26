"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui/Icon";

type StoredMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

export function ConversationsClient() {
  const [messages, setMessages] =
    useState<StoredMessage[]>([]);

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
        setMessages([]);
      }
    }
  }, []);

  const clear = () => {
    window.localStorage.removeItem(
      "twiggy-genie-conversation"
    );
    setMessages([]);
  };

  const firstUserMessage =
    messages.find(
      (message) => message.role === "user"
    )?.text ?? "New conversation";

  return (
    <main className="content-page conversations-page">
      <header className="page-header">
        <div>
          <span className="eyebrow">Conversation history</span>
          <h1>My conversations</h1>
          <p>
            Continue the current Genie conversation or
            start a fresh one.
          </p>
        </div>
      </header>

      {messages.length === 0 ? (
        <div className="empty-state">
          <Icon name="chat" size={26} />
          <h2>No saved conversation</h2>
          <p>
            Start a new conversation with Twiggy Genie.
          </p>
          <Link
            href="/dashboard"
            className="button button-primary"
          >
            Start a conversation
          </Link>
        </div>
      ) : (
        <section className="conversation-card">
          <div className="conversation-icon">
            <Icon name="spark" />
          </div>
          <div>
            <span className="eyebrow">
              Current conversation
            </span>
            <h2>{firstUserMessage}</h2>
            <p>
              {messages.length} messages saved on this device.
            </p>
          </div>
          <div className="conversation-actions">
            <Link
              href="/dashboard"
              className="button button-primary"
            >
              Continue
            </Link>
            <button
              className="button button-secondary"
              onClick={clear}
            >
              Clear
            </button>
          </div>
        </section>
      )}
    </main>
  );
}
