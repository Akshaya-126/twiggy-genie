export type AgentEvent =
  | {
      type: "status";
      status:
        | "requested"
        | "executing"
        | "succeeded"
        | "failed";
      tool: string;
      message: string;
    }
  | {
      type: "text";
      text: string;
    }
  | {
      type: "error";
      message: string;
    };

export type ToolDefinition = {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
};

export type ToolCall = {
  id?: string;
  name: string;
  args: Record<string, unknown>;
  thoughtSignature?: string;
};

export type ConversationMessage = {
  role: "user" | "assistant" | "tool";
  text: string;
  toolName?: string;
};

export type ConversationState = {
  userId: string;
  messages: ConversationMessage[];
  context: {
    restaurantIds: string[];
    dishIds: string[];
    orderIds: string[];
    confirmationId?: string;
    previewTotal?: number;
    overBudget?: boolean;
    pendingConfirmation?: {
      type: "place_order" | "cancel_order";
      orderId?: string;
      confirmationId?: string;
      highValue?: boolean;
      highValueAsked?: boolean;
      overBudget?: boolean;
      overBudgetAsked?: boolean;
    };
  };
};
