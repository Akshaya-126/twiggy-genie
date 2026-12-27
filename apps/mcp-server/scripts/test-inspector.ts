
import { spawnSync } from "node:child_process";

const apiUrl = (
  process.env.COMMERCE_API_URL ?? "http://localhost:4000"
).replace(/\/+$/, "");

const mcpUrl = (() => {
  const configuredUrl =
    process.env.MCP_SERVER_URL ?? "http://localhost:4001/mcp";

  return `${configuredUrl.replace(/\/+$/, "").replace(/\/mcp$/, "")}/mcp`;
})();

function fail(message: string): never {
  throw new Error(message);
}

async function createEvaluationToken(): Promise<string> {
  const response = await fetch(`${apiUrl}/api/eval/token`, {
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
  });

  const payload = await response.json() as {
    token?: string;
  };

  if (!response.ok || typeof payload.token !== "string") {
    fail("Unable to create an evaluation token");
  }

  return payload.token;
}

function parseInspectorJson(output: string): any {
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let index = lines.length - 1; index >= 0; index--) {
    if (!lines[index].startsWith("{")) continue;

    try {
      return JSON.parse(lines[index]);
    } catch {
      continue;
    }
  }

  fail("MCP Inspector did not return valid JSON");
}

function invokeInspector(
  inspectorArgs: string[],
  token: string
): {
  status: number;
  output: string;
} {
  const commandArgs = [
    "--yes",
    "--loglevel=silent",
    "@modelcontextprotocol/inspector",
    "--cli",
    "--transport",
    "http",
    "--server-url",
    mcpUrl,
    "--header",
    `Authorization: Bearer ${token}`,
    ...inspectorArgs
  ];

  let result;

  if (process.platform === "win32") {
    const command = [
      "&",
      "npx",
      ...commandArgs
    ]
      .map((arg) => JSON.stringify(arg))
      .join(" ");

    result = spawnSync(
      "powershell.exe",
      [
        "-NoProfile",
        "-NonInteractive",
        "-Command",
        command
      ],
      {
        encoding: "utf8",
        shell: false
      }
    );
  } else {
    result = spawnSync("npx", commandArgs, {
      encoding: "utf8",
      shell: false
    });
  }

  return {
    status: result.status ?? 1,
    output: `${result.stdout ?? ""}\n${result.stderr ?? ""}`
  };
}

function invokeTool(
  toolName: string,
  args: string[],
  token: string
) {
  const inspectorArgs = [
    "--method",
    "tools/call",
    "--tool-name",
    toolName
  ];

  if (args.length > 0) {
    inspectorArgs.push("--tool-arg", ...args);
  }

  inspectorArgs.push("--format", "json");

  return invokeInspector(inspectorArgs, token);
}

function listTools(token: string) {
  return invokeInspector(
    ["--method", "tools/list", "--format", "json"],
    token
  );
}

function parseToolPayload(
  toolName: string,
  args: string[],
  token: string
): any {
  const result = invokeTool(toolName, args, token);

  if (result.status !== 0) {
    fail(
      `${toolName} returned an MCP tool error:\n${result.output}`
    );
  }

  const inspectorResult = parseInspectorJson(result.output);
  const text = inspectorResult.result?.content?.[0]?.text;

  if (typeof text !== "string") {
    fail(`${toolName} returned no readable text result`);
  }

  let payload: any;

  try {
    payload = JSON.parse(text);
  } catch {
    fail(`${toolName} returned invalid JSON`);
  }

  if (payload.success !== true) {
    fail(`${toolName} returned an unsuccessful result`);
  }

  return payload;
}

function expectToolFailure(
  toolName: string,
  args: string[],
  token: string
): void {
  const result = invokeTool(toolName, args, token);

  if (result.status === 0) {
    const inspectorResult = parseInspectorJson(result.output);

    if (inspectorResult.error?.code !== "tool_is_error") {
      fail(`${toolName} unexpectedly succeeded`);
    }
  }
}

async function main(): Promise<void> {
  console.log("Starting Twiggy Genie MCP evaluation...");
  console.log(`MCP endpoint: ${mcpUrl}`);
  console.log(`Commerce API: ${apiUrl}`);

  const token = await createEvaluationToken();
  const secondToken = await createEvaluationToken();

  console.log("Evaluation tokens created.");

  // 1. Discover all eight MCP tools.
  const discovery = listTools(token);

  if (discovery.status !== 0) {
    fail("MCP tool discovery failed");
  }

  const discoveryPayload = parseInspectorJson(discovery.output);

  const discoveredNames = discoveryPayload.result?.tools
    ?.map((tool: { name: string }) => tool.name)
    ?.sort();

  const expectedNames = [
    "add_to_cart",
    "cancel_order",
    "get_menu",
    "place_order",
    "preview_order",
    "search_restaurants",
    "track_order",
    "view_cart"
  ];

  if (
    JSON.stringify(discoveredNames) !==
    JSON.stringify(expectedNames)
  ) {
    fail("MCP tool discovery returned unexpected tools");
  }

  console.log("PASS: All eight tools discovered.");

  // 2. Search restaurants.
  const search = parseToolPayload(
    "search_restaurants",
    ["city=Chennai"],
    token
  );

  if (!Array.isArray(search.data) || search.data.length === 0) {
    fail("search_restaurants returned no restaurants");
  }

  const restaurantId = search.data[0].id;
  const dishId = search.data[0].dishes?.[0]?.id;

  if (
    typeof restaurantId !== "string" ||
    typeof dishId !== "string"
  ) {
    fail("Restaurant or dish data is incomplete");
  }

  console.log("PASS: Restaurant search.");

  // 3. Get menu.
  const menu = parseToolPayload(
    "get_menu",
    [`restaurantId=${restaurantId}`],
    token
  );

  if (!Array.isArray(menu.data?.dishes)) {
    fail("get_menu returned no dishes");
  }

  console.log("PASS: Menu retrieval.");

  // 4. Add dish to cart.
  parseToolPayload(
    "add_to_cart",
    [`dishId=${dishId}`, "quantity=1"],
    token
  );

  console.log("PASS: Add to cart.");

  // 5. View cart.
  parseToolPayload("view_cart", [], token);

  console.log("PASS: View cart.");

  // 6. Verify user isolation.
  const secondUserCart = parseToolPayload(
    "view_cart",
    [],
    secondToken
  );

  if (
    !Array.isArray(secondUserCart.data?.items) ||
    secondUserCart.data.items.length !== 0
  ) {
    fail("Second user could access the first user's cart");
  }

  console.log("PASS: User cart isolation.");

  // 7. Preview order.
  const preview = parseToolPayload(
    "preview_order",
    ["deliveryAddress=Inspector test address"],
    token
  );

  const confirmationId = preview.data?.confirmationId;

  if (typeof confirmationId !== "string") {
    fail("preview_order returned no confirmation ID");
  }

  console.log("PASS: Order preview.");

  // 8. Place order.
  const placed = parseToolPayload(
    "place_order",
    [
      `confirmationId=${confirmationId}`,
      "confirmed=true",
      "confirmHighValue=false"
    ],
    token
  );

  const orderId = placed.data?.order?.id;

  if (typeof orderId !== "string") {
    fail("place_order returned no order ID");
  }

  console.log("PASS: Place order.");

  // 9. Track order.
  parseToolPayload(
    "track_order",
    [`orderId=${orderId}`],
    token
  );

  console.log("PASS: Track order.");

  // 10. Cancel order.
  parseToolPayload(
    "cancel_order",
    [`orderId=${orderId}`, "confirmed=true"],
    token
  );

  console.log("PASS: Cancel order.");

  // 11. Verify cancelled order cannot be cancelled again.
  expectToolFailure(
    "cancel_order",
    [`orderId=${orderId}`],
    token
  );

  console.log("PASS: Repeated cancellation rejected.");

  // 12. Verify cross-user order isolation.
  expectToolFailure(
    "track_order",
    [`orderId=${orderId}`],
    secondToken
  );

  console.log("PASS: Cross-user order access rejected.");

  // 13. Verify invalid rating rejection.
  expectToolFailure(
    "search_restaurants",
    ["minRating=6"],
    token
  );

  console.log("PASS: Invalid input rejected.");

  // 14. Verify invalid authentication rejection.
  expectToolFailure(
    "search_restaurants",
    ["city=Chennai"],
    "invalid-token"
  );

  console.log("PASS: Invalid authentication rejected.");

  console.log("\n======================================");
  console.log("ALL MCP INSPECTOR TESTS PASSED");
  console.log("All eight tools and security checks passed.");
  console.log("======================================");
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : error
  );

  process.exit(1);
});
