import { spawnSync } from "node:child_process";

const apiUrl =
  process.env.COMMERCE_API_URL ?? "http://localhost:4000";
const mcpUrl =
  process.env.MCP_SERVER_URL ?? "http://localhost:4001/mcp";

function fail(message) {
  throw new Error(message);
}

async function createEvaluationToken() {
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

  const payload = await response.json();

  if (!response.ok || typeof payload.token !== "string") {
    fail("Unable to create an evaluation token");
  }

  return payload.token;
}

function parseInspectorJson(output) {
  const lines = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let index = lines.length - 1; index >= 0; index -= 1) {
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
  inspectorArgs,
  token
) {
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

  const result =
    process.platform === "win32"
      ? spawnSync(
          "powershell.exe",
          [
            "-NoProfile",
            "-NonInteractive",
            "-Command",
            [
              "&",
              "npx",
              ...commandArgs
            ]
              .map((arg) =>
                arg.includes(" ") ||
                arg.includes('"')
                  ? JSON.stringify(arg)
                  : arg
              )
              .join(" ")
          ],
          {
            encoding: "utf8",
            shell: false
          }
        )
      : spawnSync("npx", commandArgs, {
          encoding: "utf8",
          shell: false
        });

  return {
    status: result.status ?? 1,
    output: `${result.stdout ?? ""}\n${result.stderr ?? ""}`
  };
}

function invokeTool(toolName, args, token) {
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

function listTools(token) {
  return invokeInspector(
    ["--method", "tools/list", "--format", "json"],
    token
  );
}

function parseToolPayload(toolName, args, token) {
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

  const payload = JSON.parse(text);

  if (payload.success !== true) {
    fail(`${toolName} returned an unsuccessful result`);
  }

  return payload;
}

function expectToolFailure(toolName, args, token) {
  const result = invokeTool(toolName, args, token);

  if (result.status === 0) {
    const inspectorResult = parseInspectorJson(result.output);

    if (
      inspectorResult.error?.code !== "tool_is_error"
    ) {
      fail(`${toolName} unexpectedly succeeded`);
    }
  }
}

async function main() {
  const token = await createEvaluationToken();
  const secondToken = await createEvaluationToken();

  const discovery = listTools(token);

  if (discovery.status !== 0) {
    fail("MCP tool discovery failed");
  }

  const discoveryPayload = parseInspectorJson(
    discovery.output
  );
  const discoveredNames = discoveryPayload.result?.tools
    ?.map((tool) => tool.name)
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

  if (typeof restaurantId !== "string" || typeof dishId !== "string") {
    fail("search_restaurants returned incomplete restaurant data");
  }

  const menu = parseToolPayload(
    "get_menu",
    [`restaurantId=${restaurantId}`],
    token
  );

  if (!Array.isArray(menu.data?.dishes)) {
    fail("get_menu returned no dishes");
  }

  parseToolPayload(
    "add_to_cart",
    [`dishId=${dishId}`, "quantity=1"],
    token
  );

  parseToolPayload("view_cart", [], token);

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

  const preview = parseToolPayload(
    "preview_order",
    ["deliveryAddress=Inspector test address"],
    token
  );
  const confirmationId = preview.data?.confirmationId;

  if (typeof confirmationId !== "string") {
    fail("preview_order returned no confirmation ID");
  }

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

  parseToolPayload(
    "track_order",
    [`orderId=${orderId}`],
    token
  );

  parseToolPayload(
    "cancel_order",
    [`orderId=${orderId}`, "confirmed=true"],
    token
  );

  expectToolFailure(
    "cancel_order",
    [`orderId=${orderId}`],
    token
  );

  expectToolFailure(
    "track_order",
    [`orderId=${orderId}`],
    secondToken
  );

  expectToolFailure(
    "search_restaurants",
    ["minRating=6"],
    token
  );

  expectToolFailure(
    "search_restaurants",
    ["city=Chennai"],
    "invalid-token"
  );

  console.log("All eight MCP tools passed via MCP Inspector.");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
