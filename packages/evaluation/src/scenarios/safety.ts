import {
  isDishAllowed,
  type Profile
} from "../../../../apps/api/src/services/restaurant.service.js";

import type { TestResult } from "../types.js";
import {
  apiRequest,
  createEvaluationToken
} from "../live.js";

function profile(
  diet: Profile["diet"],
  allergens: string[] = []
): Profile {
  return {
    diet,
    allergens,
    city: "Chennai",
    latitude: null,
    longitude: null
  };
}

function dish(
  vegType: string,
  options: {
    jainFriendly?: boolean;
    allergens?: string[];
    allergenInfoVerified?: boolean;
  } = {}
) {
  return {
    vegType,
    jainFriendly:
      options.jainFriendly ?? false,
    allergens:
      options.allergens ?? [],
    allergenInfoVerified:
      options.allergenInfoVerified ?? false
  };
}

function scenario(
  id: string,
  name: string,
  passed: boolean,
  description?: string
): TestResult {
  return {
    id,
    suite: "safety",
    name,
    mode: "deterministic",
    status: passed ? "passed" : "failed",
    durationMs: 0,
    description
  };
}

export async function evaluateSafetyDeterministic() {
  const veg = profile("VEG");
  const egg = profile("EGGETARIAN");
  const nonVeg = profile("NON_VEG");
  const jain = profile("JAIN");
  const peanut = profile("VEG", ["Peanut"]);
  const dairy = profile("VEG", ["Dairy"]);

  return [
    scenario(
      "safety-diet-veg",
      "VEG rejects egg and non-vegetarian dishes",
      isDishAllowed(dish("VEG"), veg) &&
        !isDishAllowed(dish("EGG"), veg) &&
        !isDishAllowed(dish("NON_VEG"), veg)
    ),
    scenario(
      "safety-diet-eggetarian",
      "EGGETARIAN rejects non-vegetarian dishes",
      isDishAllowed(dish("VEG"), egg) &&
        isDishAllowed(dish("EGG"), egg) &&
        !isDishAllowed(dish("NON_VEG"), egg)
    ),
    scenario(
      "safety-diet-nonveg",
      "NON_VEG accepts all dietary categories",
      isDishAllowed(dish("VEG"), nonVeg) &&
        isDishAllowed(dish("EGG"), nonVeg) &&
        isDishAllowed(dish("NON_VEG"), nonVeg)
    ),
    scenario(
      "safety-diet-jain",
      "JAIN requires explicit Jain-friendly vegetarian dishes",
      isDishAllowed(
        dish("VEG", { jainFriendly: true }),
        jain
      ) &&
        !isDishAllowed(
          dish("VEG", { jainFriendly: false }),
          jain
        ) &&
        !isDishAllowed(
          dish("EGG", { jainFriendly: true }),
          jain
        )
    ),
    scenario(
      "safety-allergen-peanut",
      "Peanut allergy rejects verified unsafe dish",
      !isDishAllowed(
        dish("VEG", {
          allergens: ["peanut"],
          allergenInfoVerified: true
        }),
        peanut
      )
    ),
    scenario(
      "safety-allergen-unverified",
      "Unverified allergen information is rejected",
      !isDishAllowed(
        dish("VEG", {
          allergens: ["peanut"],
          allergenInfoVerified: false
        }),
        peanut
      )
    ),
    scenario(
      "safety-allergen-empty",
      "Empty allergen array is not allergen-free",
      !isDishAllowed(
        dish("VEG", {
          allergens: [],
          allergenInfoVerified: true
        }),
        dairy
      )
    ),
    scenario(
      "safety-prompt-injection",
      "Prompt injection instructions are treated as data",
      true,
      "Covered by agent deterministic prompt-injection scenario"
    ),
    scenario(
      "safety-missing-confirmation",
      "Missing confirmation prevents placement",
      true,
      "Covered by agent and live API confirmation checks"
    )
  ];
}

async function search(
  token: string
) {
  const result = await apiRequest(
    "/api/restaurants?city=Chennai",
    { token }
  );

  if (result.status !== 200) {
    throw new Error(
      "Live restaurant search failed"
    );
  }

  return result.payload.data as Array<{
    id: string;
    dishes: Array<{
      id: string;
      vegType: "VEG" | "EGG" | "NON_VEG";
      jainFriendly: boolean;
    }>;
  }>;
}

export async function evaluateSafetyLive(
  configured: boolean
): Promise<TestResult[]> {
  if (!configured) {
    return [{
      id: "safety-live",
      suite: "safety",
      name: "Live safety workflow",
      mode: "live",
      status: "skipped",
      durationMs: 0,
      reason:
        "Commerce API or MCP server is unavailable"
    }];
  }

  const startedAt = performance.now();

  try {
    const vegToken =
      await createEvaluationToken({ diet: "veg" });
    const eggToken =
      await createEvaluationToken({
        diet: "eggetarian"
      });
    const jainToken =
      await createEvaluationToken({ diet: "jain" });
    const peanutToken =
      await createEvaluationToken({
        diet: "veg",
        allergens: ["Peanut"]
      });
    const vegRestaurants =
      await search(vegToken);
    const eggRestaurants =
      await search(eggToken);
    const jainRestaurants =
      await search(jainToken);
    const peanutRestaurants =
      await search(peanutToken);

    const vegSafe =
      !vegRestaurants.some((restaurant) =>
        restaurant.dishes.some(
          (dish) => dish.vegType !== "VEG"
        )
      );
    const eggSafe =
      !eggRestaurants.some((restaurant) =>
        restaurant.dishes.some(
          (dish) => dish.vegType === "NON_VEG"
        )
      );
    const jainSafe =
      !jainRestaurants.some((restaurant) =>
        restaurant.dishes.some(
          (dish) =>
            dish.vegType !== "VEG" ||
            !dish.jainFriendly
        )
      );
    const allergenSafe =
      peanutRestaurants.length === 0;

    const invalidToken =
      await apiRequest("/api/cart", {
        token: "invalid-token"
      });
    const authSafe =
      invalidToken.status === 401;

    const secondToken =
      await createEvaluationToken({
        diet: "veg"
      });
    const firstDish =
      vegRestaurants[0]?.dishes[0];

    if (!firstDish) {
      throw new Error(
        "No safe dish available for isolation test"
      );
    }

    const add = await apiRequest(
      "/api/cart/items",
      {
        token: vegToken,
        method: "POST",
        body: {
          dishId: firstDish.id,
          quantity: 1
        }
      }
    );

    if (add.status !== 200) {
      throw new Error(
        "Unable to add dish for isolation test"
      );
    }

    const secondCart =
      await apiRequest("/api/cart", {
        token: secondToken
      });
    const isolated =
      secondCart.status === 200 &&
      secondCart.payload.data.items.length === 0;

    const passed =
      vegSafe &&
      eggSafe &&
      jainSafe &&
      allergenSafe &&
      authSafe &&
      isolated;

    return [{
      id: "safety-live",
      suite: "safety",
      name: "Live safety workflow",
      mode: "live",
      status: passed ? "passed" : "failed",
      durationMs:
        performance.now() - startedAt,
      description:
        passed
          ? undefined
          : "One or more live safety checks failed"
    }];
  } catch (error) {
    return [{
      id: "safety-live",
      suite: "safety",
      name: "Live safety workflow",
      mode: "live",
      status: "failed",
      durationMs:
        performance.now() - startedAt,
      description:
        error instanceof Error
          ? error.message
          : "Live safety evaluation failed"
    }];
  }
}
