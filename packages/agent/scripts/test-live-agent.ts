import "dotenv/config";

import { createAgentFromEnv } from "../src/config.js";

const commerceApiUrl =
  process.env.COMMERCE_API_URL ??
  "http://localhost:4000";

async function createEvaluationToken(): Promise<string> {
  const response = await fetch(
    `${commerceApiUrl}/api/eval/token`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        diet: "veg",
        allergens: [],
        city: "Chennai",
        budget: 500
      })
    }
  );

  const payload = await response.json();

  if (
    !response.ok ||
    typeof payload.token !== "string"
  ) {
    throw new Error(
      "Unable to create a fresh evaluation token"
    );
  }

  return payload.token;
}

async function main() {
  const token = await createEvaluationToken();
  const agent = createAgentFromEnv();
  const succeededTools = new Set<string>();
  const messages = [
    {
      text:
        "Find restaurants in Chennai that match my saved dietary preferences.",
      tool: "search_restaurants"
    },
    {
      text: "Show me the menu of the first restaurant.",
      tool: "get_menu"
    },
    {
      text: "Add the first dish to my cart.",
      tool: "add_to_cart"
    },
    {
      text: "Show my cart.",
      tool: "view_cart"
    },
    {
      text:
        "Preview my order for delivery at Test address 123.",
      tool: "preview_order"
    },
    {
      text: "Yes, place my order.",
      tool: "place_order"
    },
    {
      text: "Track my order.",
      tool: "track_order"
    },
    {
      text: "Yes, cancel my order.",
      tool: "cancel_order"
    }
  ];

  for (const message of messages) {
    let attempt = 0;

    while (
      !succeededTools.has(message.tool) &&
      attempt < 3
    ) {
      attempt += 1;

      for await (
        const event of agent.run(
          "live-natural-language-test",
          token,
          message.text
        )
      ) {
        if (
          process.env.AGENT_LIVE_DEBUG === "true"
        ) {
          if (event.type === "status") {
            console.log(
              `${message.text} -> ${event.status}: ${event.tool}`
            );
          } else if (event.type === "text") {
            console.log(
              `${message.text} -> text: ${event.text}`
            );
          }
        }

        if (
          event.type === "status" &&
          event.status === "succeeded"
        ) {
          succeededTools.add(event.tool);
        }

        if (event.type === "error") {
          if (attempt >= 3) {
            throw new Error(event.message);
          }
        }
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 8000)
      );
    }
  }

  const expectedTools = [
    "search_restaurants",
    "get_menu",
    "add_to_cart",
    "view_cart",
    "preview_order",
    "place_order",
    "track_order",
    "cancel_order"
  ];

  const missingTools = expectedTools.filter(
    (tool) => !succeededTools.has(tool)
  );

  if (missingTools.length > 0) {
    throw new Error(
      `Missing live tools: ${missingTools.join(", ")}`
    );
  }

  console.log(
    "Live natural-language workflow passed for all eight tools."
  );
}

main().catch((error) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Live agent test failed"
  );
  process.exit(1);
});
