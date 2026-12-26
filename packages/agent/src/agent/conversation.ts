import type {
  ConversationMessage,
  ConversationState
} from "../types.js";

export type ConversationContext = {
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

export class ConversationManager {
  private readonly states = new Map<
    string,
    ConversationState
  >();

  constructor(
    private readonly maxMessages = 40
  ) {}

  getState(userId: string): ConversationState {
    let state = this.states.get(userId);

    if (!state) {
      state = {
        userId,
        messages: [],
        context: {
          restaurantIds: [],
          dishIds: [],
          orderIds: []
        }
      };
      this.states.set(userId, state);
    }

    return state;
  }

  append(
    userId: string,
    message: ConversationMessage
  ): void {
    const state = this.getState(userId);
    state.messages.push(message);

    if (state.messages.length > this.maxMessages) {
      state.messages.splice(
        0,
        state.messages.length - this.maxMessages
      );
    }
  }

  updateContext(
    userId: string,
    context: Partial<ConversationContext>
  ): void {
    const state = this.getState(userId);
    state.context = {
      ...state.context,
      ...context
    };
  }

  addReferences(
    userId: string,
    references: {
      restaurantIds?: string[];
      dishIds?: string[];
      orderIds?: string[];
    }
  ): void {
    const state = this.getState(userId);

    state.context.restaurantIds = [
      ...new Set([
        ...state.context.restaurantIds,
        ...(references.restaurantIds ?? [])
      ])
    ].slice(-20);

    state.context.dishIds = [
      ...new Set([
        ...state.context.dishIds,
        ...(references.dishIds ?? [])
      ])
    ].slice(-20);

    state.context.orderIds = [
      ...new Set([
        ...state.context.orderIds,
        ...(references.orderIds ?? [])
      ])
    ].slice(-20);
  }

  clear(userId: string): void {
    this.states.delete(userId);
  }
}
