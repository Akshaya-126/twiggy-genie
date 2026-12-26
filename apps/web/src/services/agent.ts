import type { AgentEvent } from "@/types/api";

export async function streamAgentMessage(
  token: string,
  message: string,
  onEvent: (event: AgentEvent) => void
) {
  const response = await fetch(
    process.env.NEXT_PUBLIC_AGENT_URL ??
      "/api/agent/stream",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message })
    }
  );

  if (!response.ok || !response.body) {
    throw new Error(
      "The Genie agent is temporarily unavailable"
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();

    if (done) break;

    buffer += decoder.decode(value, {
      stream: true
    });

    const parts = buffer.split("\n\n");
    buffer = parts.pop() ?? "";

    for (const part of parts) {
      const dataLine = part
        .split("\n")
        .find((line) => line.startsWith("data: "));

      if (!dataLine) continue;

      const event = JSON.parse(
        dataLine.slice(6)
      ) as AgentEvent;
      onEvent(event);
    }
  }
}
