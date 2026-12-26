import {
  createPartFromFunctionCall,
  createPartFromFunctionResponse,
  type Content,
  type FunctionDeclaration
} from "@google/genai";

import { AgentError } from "../errors.js";
import type {
  GeminiStreamClient,
  GeminiChunk
} from "../gemini/client.js";
import { buildSystemPrompt } from "../gemini/prompts.js";
import type { McpClient } from "../mcp/client.js";
import { ToolExecutor } from "../mcp/tool-executor.js";
import type {
  AgentEvent,
  ConversationMessage,
  ToolCall,
  ToolDefinition
} from "../types.js";
import {
  ConversationManager
} from "./conversation.js";

export type AgentOrchestratorConfig = {
  gemini: GeminiStreamClient;
  mcpUrl: string;
  connectMcp: (
    url: string,
    token: string
  ) => Promise<McpClient>;
  conversations?: ConversationManager;
  maxToolCalls?: number;
};

function toFunctionDeclaration(
  tool: ToolDefinition
): FunctionDeclaration {
  const inputSchema =
    tool.name === "cancel_order"
      ? {
          ...tool.inputSchema,
          properties: {
            ...(
              tool.inputSchema.properties as
                | Record<string, unknown>
                | undefined
            ),
            confirmed: {
              type: "boolean",
              enum: [true]
            }
          },
          required: [
            ...new Set([
              ...(
                tool.inputSchema.required as
                  | string[]
                  | undefined
              ) ?? [],
              "confirmed"
            ])
          ]
        }
      : tool.inputSchema;

  return {
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: inputSchema
  };
}

function toGeminiContents(
  messages: ConversationMessage[]
): Content[] {
  return messages.map((message) => ({
    role:
      message.role === "assistant" ? "model" : "user",
    parts: [
      {
        text:
          message.role === "tool"
            ? `Tool ${message.toolName ?? "result"}: ${message.text}`
            : message.text
      }
    ]
  }));
}

function extractReferences(
  toolName: string,
  payload: Record<string, unknown>
) {
  const data =
    payload.data &&
    typeof payload.data === "object" &&
    !Array.isArray(payload.data)
      ? payload.data as Record<string, unknown>
      : payload;

  const restaurantIds: string[] = [];
  const dishIds: string[] = [];
  const orderIds: string[] = [];

  if (toolName === "search_restaurants") {
    const restaurants = data.data;

    if (Array.isArray(restaurants)) {
      for (const restaurant of restaurants) {
        if (
          typeof restaurant === "object" &&
          restaurant !== null &&
          typeof restaurant.id === "string"
        ) {
          restaurantIds.push(restaurant.id);
        }

        const dishes =
          typeof restaurant === "object" &&
          restaurant !== null &&
          Array.isArray(restaurant.dishes)
            ? restaurant.dishes
            : [];

        for (const dish of dishes) {
          if (
            typeof dish === "object" &&
            dish !== null &&
            typeof dish.id === "string"
          ) {
            dishIds.push(dish.id);
          }
        }
      }
    }
  }

  if (toolName === "get_menu") {
    const dishes = data.dishes;

    if (Array.isArray(dishes)) {
      for (const dish of dishes) {
        if (
          typeof dish === "object" &&
          dish !== null &&
          typeof dish.id === "string"
        ) {
          dishIds.push(dish.id);
        }
      }
    }
  }

  if (
    toolName === "place_order" &&
    typeof data.order === "object" &&
    data.order !== null
  ) {
    const order = data.order as Record<string, unknown>;

    if (typeof order.id === "string") {
      orderIds.push(order.id);
    }
  }

  if (
    toolName === "track_order" &&
    typeof data.id === "string"
  ) {
    orderIds.push(data.id);
  }

  return {
    restaurantIds,
    dishIds,
    orderIds
  };
}

function getToolCalls(
  chunk: GeminiChunk
): ToolCall[] {
  return (chunk.functionCalls ?? [])
    .filter(
      (call): call is {
        id?: string;
        name: string;
        args?: Record<string, unknown>;
        thoughtSignature?: string;
      } => typeof call.name === "string"
    )
    .map((call) => ({
      id: call.id,
      name: call.name,
      args: call.args ?? {},
      thoughtSignature: call.thoughtSignature
    }));
}

export class AgentOrchestrator {
  private readonly conversations: ConversationManager;
  private readonly maxToolCalls: number;

  constructor(
    private readonly config: AgentOrchestratorConfig
  ) {
    this.conversations =
      config.conversations ?? new ConversationManager();
    this.maxToolCalls = config.maxToolCalls ?? 8;
  }

  async *run(
    userId: string,
    bearerToken: string,
    message: string
  ): AsyncGenerator<AgentEvent> {
    const state = this.conversations.getState(userId);
    this.conversations.append(userId, {
      role: "user",
      text: message
    });

    let mcp: McpClient | undefined;

    try {
      mcp = await this.config.connectMcp(
        this.config.mcpUrl,
        bearerToken
      );
      const tools = await mcp.discoverTools();
      const executor = new ToolExecutor(mcp, tools);
      const functionDeclarations =
        tools.map(toFunctionDeclaration);
      const contents = toGeminiContents(
        state.messages
      );
      let toolCalls = 0;
      let assistantText = "";

      while (true) {
        const stream =
          await this.config.gemini.stream({
            contents,
            functionDeclarations,
            systemInstruction: buildSystemPrompt(
              state.context
            )
          });
        const calls: ToolCall[] = [];

        for await (const chunk of stream) {
          if (chunk.text) {
            assistantText += chunk.text;
            yield {
              type: "text",
              text: chunk.text
            };
          }

          calls.push(...getToolCalls(chunk));
        }

        if (calls.length === 0) {
          this.conversations.append(userId, {
            role: "assistant",
            text: assistantText
          });
          return;
        }

        if (
          toolCalls + calls.length >
          this.maxToolCalls
        ) {
          yield {
            type: "error",
            message:
              "Maximum tool-call limit reached"
          };
          return;
        }

        contents.push({
          role: "model",
          parts: calls.map((call) => {
            const part = createPartFromFunctionCall(
              call.name,
              call.args
            );
            part.thoughtSignature =
              call.thoughtSignature;

            return part;
          })
        });

        for (const call of calls) {
          toolCalls += 1;

          if (toolCalls > this.maxToolCalls) {
            yield {
              type: "error",
              message:
                "Maximum tool-call limit reached"
            };
            return;
          }

          yield {
            type: "status",
            status: "requested",
            tool: call.name,
            message: `Requested ${call.name}`
          };

          const confirmationError =
            this.validateConfirmation(
              userId,
              call,
              message
            );

          if (confirmationError) {
            yield {
              type: "status",
              status: "failed",
              tool: call.name,
              message: confirmationError
            };

            const pending =
              state.context.pendingConfirmation;

            if (
              confirmationError ===
                "High-value order confirmation is required" &&
              pending?.type === "place_order"
            ) {
              this.conversations.updateContext(userId, {
                pendingConfirmation: {
                  ...pending,
                  highValueAsked: true
                }
              });
            }

            if (
              confirmationError ===
                "Over-budget confirmation is required" &&
              pending?.type === "place_order"
            ) {
              this.conversations.updateContext(userId, {
                pendingConfirmation: {
                  ...pending,
                  overBudgetAsked: true
                }
              });
            }

            yield {
              type: "text",
              text:
                call.name === "cancel_order"
                  ? "Please confirm that you want to cancel this order."
                  : confirmationError ===
                      "High-value order confirmation is required"
                    ? "This order exceeds ₹2,000. Please confirm it again."
                  : confirmationError ===
                      "Over-budget confirmation is required"
                    ? "This order exceeds your saved budget. Please confirm that you want to proceed."
                  : "Please confirm the order preview before placement."
            };
            return;
          }

          yield {
            type: "status",
            status: "executing",
            tool: call.name,
            message: `Executing ${call.name}`
          };

          try {
            const payload =
              await executor.execute(
                call.name,
                call.args
              );

            yield {
              type: "status",
              status: "succeeded",
              tool: call.name,
              message: `${call.name} succeeded`
            };

            this.conversations.append(userId, {
              role: "tool",
              toolName: call.name,
              text: JSON.stringify(payload)
            });
            this.updateContext(
              userId,
              call.name,
              payload
            );

            contents.push({
              role: "user",
              parts: [
                createPartFromFunctionResponse(
                  call.id ?? "",
                  call.name,
                  payload
                )
              ]
            });
          } catch (error) {
            const message =
              error instanceof AgentError
                ? error.message
                : "Tool execution failed";

            yield {
              type: "status",
              status: "failed",
              tool: call.name,
              message
            };
            contents.push({
              role: "user",
              parts: [
                createPartFromFunctionResponse(
                  call.id ?? "",
                  call.name,
                  {
                    error: message
                  }
                )
              ]
            });
          }
        }

        assistantText = "";
      }

      yield {
        type: "error",
        message: "Maximum tool-call limit reached"
      };
    } catch (error) {
      yield {
        type: "error",
        message:
          error instanceof AgentError
            ? error.message
            : "Agent request failed"
      };
    } finally {
      await mcp?.close();
    }
  }

  private validateConfirmation(
    userId: string,
    call: ToolCall,
    message: string
  ): string | null {
    const state = this.conversations.getState(userId);

    if (call.name === "place_order") {
      if (
        state.context.pendingConfirmation
          ?.type !== "place_order" ||
        state.context.confirmationId !==
          call.args.confirmationId
      ) {
        return "Preview the order before placement";
      }

      if (call.args.confirmed !== true) {
        return "Order confirmation is required";
      }

      if (!isExplicitConfirmation(message)) {
        return "Explicit order confirmation is required";
      }

      if (
        (state.context.previewTotal ?? 0) > 2000 &&
        call.args.confirmHighValue !== true
      ) {
        return "High-value order confirmation is required";
      }

      if (
        state.context.overBudget === true &&
        state.context.pendingConfirmation
          ?.overBudgetAsked !== true
      ) {
        return "Over-budget confirmation is required";
      }

      if (
        (state.context.previewTotal ?? 0) > 2000 &&
        call.args.confirmHighValue === true &&
        state.context.pendingConfirmation
          ?.highValueAsked !== true
      ) {
        return "High-value order confirmation is required";
      }
    }

    if (
      call.name === "cancel_order" &&
      (
        call.args.confirmed !== true ||
        !isExplicitConfirmation(message)
      )
    ) {
      return "Cancellation confirmation is required";
    }

    return null;
  }

  private updateContext(
    userId: string,
    toolName: string,
    payload: Record<string, unknown>
  ): void {
    const references = extractReferences(
      toolName,
      payload
    );
    this.conversations.addReferences(
      userId,
      references
    );

    const data =
      payload.data &&
      typeof payload.data === "object" &&
      !Array.isArray(payload.data)
        ? payload.data as Record<string, unknown>
        : payload;

    if (
      toolName === "preview_order" &&
      typeof data.confirmationId === "string"
    ) {
      this.conversations.updateContext(userId, {
        confirmationId: data.confirmationId,
        previewTotal:
          typeof data.total === "number"
            ? data.total
            : undefined,
        overBudget:
          typeof data.overBudget === "boolean"
            ? data.overBudget
            : undefined,
        pendingConfirmation: {
          type: "place_order",
          confirmationId: data.confirmationId,
          highValue:
            typeof data.total === "number" &&
            data.total > 2000,
          highValueAsked: false,
          overBudget:
            typeof data.overBudget === "boolean"
              ? data.overBudget
              : false,
          overBudgetAsked: false
        }
      });
    }

    if (
      toolName === "place_order" ||
      toolName === "cancel_order"
    ) {
      this.conversations.updateContext(userId, {
        pendingConfirmation: undefined
      });
    }
  }

}

function isExplicitConfirmation(message: string): boolean {
  return /\b(yes|confirm|confirmed|proceed|approve|go ahead|do it)\b/i.test(
    message
  );
}
