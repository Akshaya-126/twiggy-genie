import { createHash } from "node:crypto";
import dotenv from "dotenv";
import { z } from "zod";

import { createAgentFromEnv } from "agent";

dotenv.config({
  path: "../../packages/agent/.env"
});

const bodySchema = z.object({
  message: z.string().trim().min(1).max(4000)
});

const agents = new Map<
  string,
  ReturnType<typeof createAgentFromEnv>
>();

function getBearerToken(
  request: Request
): string | null {
  const authorization =
    request.headers.get("authorization");

  if (
    !authorization ||
    !authorization.startsWith("Bearer ")
  ) {
    return null;
  }

  return authorization.slice(7).trim() || null;
}

export async function POST(request: Request) {
  const token = getBearerToken(request);

  if (!token) {
    return Response.json(
      { error: "Authentication token required" },
      { status: 401 }
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  const parsed = bodySchema.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Invalid message" },
      { status: 400 }
    );
  }

  const userId = createHash("sha256")
    .update(token)
    .digest("hex");
  let agent = agents.get(userId);

  if (!agent) {
    try {
      agent = createAgentFromEnv();
      agents.set(userId, agent);
    } catch {
      return Response.json(
        {
          error:
            "The Genie agent is not configured"
        },
        { status: 503 }
      );
    }
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (
          const event of agent.run(
            userId,
            token,
            parsed.data.message
          )
        ) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify(event)}\n\n`
            )
          );
        }

        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "done"
            })}\n\n`
          )
        );
      } catch {
        controller.enqueue(
          encoder.encode(
            `data: ${JSON.stringify({
              type: "error",
              message:
                "The Genie agent request failed"
            })}\n\n`
          )
        );
      } finally {
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive"
    }
  });
}
