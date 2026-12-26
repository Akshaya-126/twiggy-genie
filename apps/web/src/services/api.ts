import type {
  ApiResponse,
  AuthUser,
  Cart,
  Order,
  OrderPreview,
  Restaurant,
  RestaurantMenu,
  UserProfile
} from "@/types/api";

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiError";
  }
}

function getApiUrl(): string {
  return (
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:4000"
  ).replace(/\/+$/, "");
}

async function request<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    token?: string;
    body?: unknown;
  } = {}
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(
      `${getApiUrl()}${path}`,
      {
        method: options.method ?? "GET",
        headers: {
          "content-type": "application/json",
          ...(options.token
            ? {
                authorization:
                  `Bearer ${options.token}`
              }
            : {})
        },
        ...(options.body !== undefined
          ? {
              body: JSON.stringify(options.body)
            }
          : {})
      }
    );
  } catch {
    throw new ApiError(
      "Unable to reach the Commerce API",
      0
    );
  }

  let payload: ApiResponse<T>;

  try {
    payload = await response.json();
  } catch {
    throw new ApiError(
      "The Commerce API returned an invalid response",
      response.status
    );
  }

  if (!response.ok) {
    if (
      response.status === 401 &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new Event("twiggy-auth-expired")
      );
    }

    throw new ApiError(
      payload.message ??
        "The request could not be completed",
      response.status
    );
  }

  return payload.data as T;
}

export const api = {
  async signup(input: {
    email: string;
    password: string;
    diet: "veg" | "nonveg" | "jain" | "eggetarian";
    allergens: string[];
    city: string;
    budget: number;
    address?: string;
  }) {
    const response = await fetch(
      `${getApiUrl()}/api/auth/signup`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(input)
      }
    );
    const payload = await response.json();

    if (!response.ok) {
      throw new ApiError(
        payload.message ??
          "Unable to create account",
        response.status
      );
    }

    return {
      token: payload.token as string,
      user: payload.user as AuthUser
    };
  },

  async login(input: {
    email: string;
    password: string;
  }) {
    const response = await fetch(
      `${getApiUrl()}/api/auth/login`,
      {
        method: "POST",
        headers: {
          "content-type": "application/json"
        },
        body: JSON.stringify(input)
      }
    );
    const payload = await response.json();

    if (!response.ok) {
      throw new ApiError(
        payload.message ??
          "Unable to login",
        response.status
      );
    }

    return {
      token: payload.token as string,
      user: payload.user as AuthUser
    };
  },

  getProfile(token: string) {
    return request<{
      id: string;
      email: string | null;
      profile: UserProfile | null;
    }>("/api/profile", { token });
  },

  updateProfile(
    token: string,
    input: {
      diet: UserProfile["diet"];
      allergens: string[];
      city: string;
      budget: number;
      address?: string;
    }
  ) {
    return request<UserProfile>(
      "/api/profile",
      {
        method: "PATCH",
        token,
        body: input
      }
    );
  },

  searchRestaurants(
    token: string,
    filters: {
      city?: string;
      cuisine?: string;
      minRating?: number;
      maxPrice?: number;
      maxDistance?: number;
    }
  ) {
    const query = new URLSearchParams();

    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined) {
        query.set(key, String(value));
      }
    }

    const queryString = query.toString();

    return request<Restaurant[]>(
      `/api/restaurants${queryString ? `?${queryString}` : ""}`,
      { token }
    );
  },

  getMenu(token: string, restaurantId: string) {
    return request<RestaurantMenu>(
      `/api/restaurants/${encodeURIComponent(restaurantId)}/menu`,
      { token }
    );
  },

  getCart(token: string) {
    return request<Cart>("/api/cart", { token });
  },

  addToCart(
    token: string,
    dishId: string,
    quantity = 1
  ) {
    return request<unknown>(
      "/api/cart/items",
      {
        method: "POST",
        token,
        body: { dishId, quantity }
      }
    );
  },

  updateCartItem(
    token: string,
    dishId: string,
    quantity: number
  ) {
    return request<unknown>(
      `/api/cart/items/${encodeURIComponent(dishId)}`,
      {
        method: "PATCH",
        token,
        body: { quantity }
      }
    );
  },

  removeCartItem(
    token: string,
    dishId: string
  ) {
    return request<unknown>(
      `/api/cart/items/${encodeURIComponent(dishId)}`,
      {
        method: "DELETE",
        token
      }
    );
  },

  previewOrder(
    token: string,
    deliveryAddress: string
  ) {
    return request<OrderPreview>(
      "/api/orders/preview",
      {
        method: "POST",
        token,
        body: { deliveryAddress }
      }
    );
  },

  placeOrder(
    token: string,
    confirmationId: string,
    confirmHighValue: boolean
  ) {
    return request<{ order: Order }>(
      "/api/orders/place",
      {
        method: "POST",
        token,
        body: {
          confirmationId,
          confirmHighValue
        }
      }
    );
  },

  listOrders(token: string) {
    return request<Order[]>("/api/orders", {
      token
    });
  },

  trackOrder(token: string, orderId: string) {
    return request<Order>(
      `/api/orders/${encodeURIComponent(orderId)}`,
      { token }
    );
  },

  cancelOrder(token: string, orderId: string) {
    return request<unknown>(
      `/api/orders/${encodeURIComponent(orderId)}/cancel`,
      {
        method: "POST",
        token
      }
    );
  }
};
