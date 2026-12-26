export type DietPreference =
  | "VEG"
  | "NON_VEG"
  | "JAIN"
  | "EGGETARIAN";

export type UserProfile = {
  id: string;
  userId: string;
  diet: DietPreference;
  allergens: string[];
  defaultBudget: number | null;
  address: string | null;
  city: string;
  latitude: number | null;
  longitude: number | null;
};

export type AuthUser = {
  id: string;
  email: string | null;
  profile: UserProfile | null;
};

export type ApiResponse<T> = {
  success: boolean;
  data?: T;
  message?: string;
  token?: string;
  user?: AuthUser;
};

export type Restaurant = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  priceBand: number;
  distanceKm: number | null;
  estimatedEtaMinutes: number | null;
  compatibleDishCount: number;
  dishes: DishSummary[];
};

export type DishSummary = {
  id: string;
  name: string;
  vegType: "VEG" | "EGG" | "NON_VEG";
  jainFriendly: boolean;
  price: number;
  rating: number;
  spiceLevel: number;
};

export type MenuDish = DishSummary & {
  allergens: string[] | null;
  allergenInfoVerified: boolean;
  prepMinutes: number;
};

export type RestaurantMenu = {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  rating: number;
  isOpen: boolean;
  dishes: MenuDish[];
};

export type CartItem = {
  dishId: string;
  name: string;
  restaurant: string;
  quantity: number;
  unitPrice: number;
  itemTotal: number;
};

export type Cart = {
  cartId: string;
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  budget: number;
  overBudget: boolean;
};

export type OrderPreview = {
  confirmationId: string;
  expiresAt: string;
  restaurant: string;
  deliveryAddress: string;
  deliveryCity: string;
  items: Array<{
    dishId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    itemTotal: number;
  }>;
  subtotal: number;
  deliveryFee: number;
  total: number;
  budget: number;
  overBudget: boolean;
  requiresHighValueConfirmation: boolean;
  confirmationRequired: boolean;
};

export type OrderItem = {
  id: string;
  dishId: string;
  dishName: string;
  quantity: number;
  unitPrice: number;
};

export type OrderEvent = {
  id: string;
  status: string;
  description: string | null;
  createdAt: string;
};

export type Order = {
  id: string;
  status: string;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryAddress: string;
  deliveryCity: string;
  createdAt: string;
  items: OrderItem[];
  events: OrderEvent[];
};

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
    }
  | {
      type: "done";
    };
