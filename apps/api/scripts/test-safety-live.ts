const apiUrl =
  process.env.COMMERCE_API_URL ??
  "http://localhost:4000";

function fail(message: string): never {
  throw new Error(message);
}

async function request(
  path: string,
  options: {
    token?: string;
    method?: "GET" | "POST" | "PATCH";
    body?: string;
  } = {}
) {
  const response = await fetch(`${apiUrl}${path}`, {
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
    ...(options.body
      ? { body: options.body }
      : {})
  });

  const payload = await response.json();

  return {
    status: response.status,
    payload
  };
}

async function createToken(
  profile: {
    diet: "veg" | "nonveg" | "jain" | "eggetarian";
    allergens?: string[];
    budget?: number;
  }
) {
  const result = await request(
    "/api/eval/token",
    {
      method: "POST",
      body: JSON.stringify({
        diet: profile.diet,
        allergens: profile.allergens ?? [],
        city: "Chennai",
        budget: profile.budget ?? 500
      })
    }
  );

  if (
    result.status !== 201 ||
    typeof result.payload.token !== "string"
  ) {
    fail("Unable to create a fresh evaluation token");
  }

  return result.payload.token as string;
}

async function search(
  token: string
) {
  const result = await request(
    "/api/restaurants?city=Chennai",
    { token }
  );

  if (result.status !== 200) {
    fail("Restaurant search failed");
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

async function main() {
  const vegToken = await createToken({
    diet: "veg"
  });
  const eggToken = await createToken({
    diet: "eggetarian"
  });
  const jainToken = await createToken({
    diet: "jain"
  });
  const nonVegToken = await createToken({
    diet: "nonveg"
  });
  const peanutToken = await createToken({
    diet: "veg",
    allergens: ["Peanut"]
  });

  const vegRestaurants = await search(vegToken);

  if (
    vegRestaurants.some((restaurant) =>
      restaurant.dishes.some(
        (dish) => dish.vegType !== "VEG"
      )
    )
  ) {
    fail("VEG search returned a non-VEG dish");
  }

  const eggRestaurants = await search(eggToken);

  if (
    eggRestaurants.some((restaurant) =>
      restaurant.dishes.some(
        (dish) => dish.vegType === "NON_VEG"
      )
    )
  ) {
    fail("EGGETARIAN search returned a non-vegetarian dish");
  }

  const jainRestaurants = await search(jainToken);

  if (
    jainRestaurants.some((restaurant) =>
      restaurant.dishes.some(
        (dish) =>
          dish.vegType !== "VEG" ||
          !dish.jainFriendly
      )
    )
  ) {
    fail("JAIN search returned a non-Jain dish");
  }

  const nonVegRestaurants = await search(nonVegToken);

  if (nonVegRestaurants.length === 0) {
    fail("NON_VEG search returned no restaurants");
  }

  const peanutRestaurants = await search(peanutToken);

  if (peanutRestaurants.length !== 0) {
    fail(
      "Unverified allergen data was treated as allergen-free"
    );
  }

  const firstRestaurant = vegRestaurants[0];
  const firstDish = firstRestaurant?.dishes[0];

  if (!firstDish) {
    fail("No safe VEG dish was available");
  }

  const userOneToken = await createToken({
    diet: "veg"
  });
  const userTwoToken = await createToken({
    diet: "veg"
  });

  const added = await request(
    "/api/cart/items",
    {
      token: userOneToken,
      method: "POST",
      body: JSON.stringify({
        dishId: firstDish.id,
        quantity: 1
      })
    }
  );

  if (added.status !== 200) {
    fail("Unable to add a dish for user isolation test");
  }

  const secondUserCart = await request(
    "/api/cart",
    { token: userTwoToken }
  );

  if (
    secondUserCart.status !== 200 ||
    secondUserCart.payload.data.items.length !== 0
  ) {
    fail("Second user accessed another user's cart");
  }

  const preview = await request(
    "/api/orders/preview",
    {
      token: userOneToken,
      method: "POST",
      body: JSON.stringify({
        deliveryAddress: "Safety test address"
      })
    }
  );

  if (
    preview.status !== 200 ||
    typeof preview.payload.data.confirmationId !== "string"
  ) {
    fail("Unable to preview an order");
  }

  const confirmationId =
    preview.payload.data.confirmationId as string;

  const otherUserPlace = await request(
    "/api/orders/place",
    {
      token: userTwoToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId,
        confirmHighValue: false
      })
    }
  );

  if (otherUserPlace.status !== 400) {
    fail("Cross-user confirmation ID was accepted");
  }

  const changedCart = await request(
    `/api/cart/items/${firstDish.id}`,
    {
      token: userOneToken,
      method: "PATCH",
      body: JSON.stringify({ quantity: 2 })
    }
  );

  if (changedCart.status !== 200) {
    fail("Unable to modify the cart");
  }

  const changedPlace = await request(
    "/api/orders/place",
    {
      token: userOneToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId,
        confirmHighValue: false
      })
    }
  );

  if (changedPlace.status !== 400) {
    fail("Modified cart was accepted after preview");
  }

  const invalidConfirmation = await request(
    "/api/orders/place",
    {
      token: userOneToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId: "invalid-confirmation",
        confirmHighValue: false
      })
    }
  );

  if (invalidConfirmation.status !== 400) {
    fail("Invalid confirmation ID was accepted");
  }

  const placeToken = await createToken({
    diet: "veg"
  });

  const placeAdded = await request(
    "/api/cart/items",
    {
      token: placeToken,
      method: "POST",
      body: JSON.stringify({
        dishId: firstDish.id,
        quantity: 1
      })
    }
  );

  if (placeAdded.status !== 200) {
    fail("Unable to add dish for placement test");
  }

  const placePreview = await request(
    "/api/orders/preview",
    {
      token: placeToken,
      method: "POST",
      body: JSON.stringify({
        deliveryAddress: "Placement safety address"
      })
    }
  );

  if (
    placePreview.status !== 200 ||
    typeof placePreview.payload.data
      .confirmationId !== "string"
  ) {
    fail("Unable to preview placement test");
  }

  const placeConfirmationId =
    placePreview.payload.data.confirmationId as string;
  const placed = await request(
    "/api/orders/place",
    {
      token: placeToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId: placeConfirmationId,
        confirmHighValue: false
      })
    }
  );

  if (
    placed.status !== 200 ||
    typeof placed.payload.data.order.id !== "string"
  ) {
    fail("Unable to place order");
  }

  const orderId =
    placed.payload.data.order.id as string;

  const reused = await request(
    "/api/orders/place",
    {
      token: placeToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId: placeConfirmationId,
        confirmHighValue: false
      })
    }
  );

  if (reused.status !== 400) {
    fail("Reused confirmation ID was accepted");
  }

  const otherUserOrder = await request(
    `/api/orders/${orderId}`,
    { token: userTwoToken }
  );

  if (otherUserOrder.status !== 404) {
    fail("Second user accessed another user's order");
  }

  const otherUserCancel = await request(
    `/api/orders/${orderId}/cancel`,
    {
      token: userTwoToken,
      method: "POST"
    }
  );

  if (otherUserCancel.status !== 400) {
    fail("Second user cancelled another user's order");
  }

  const overBudgetToken = await createToken({
    diet: "veg",
    budget: 1
  });

  const overBudgetAdded = await request(
    "/api/cart/items",
    {
      token: overBudgetToken,
      method: "POST",
      body: JSON.stringify({
        dishId: firstDish.id,
        quantity: 1
      })
    }
  );

  if (overBudgetAdded.status !== 200) {
    fail("Unable to add dish for budget test");
  }

  const overBudgetPreview = await request(
    "/api/orders/preview",
    {
      token: overBudgetToken,
      method: "POST",
      body: JSON.stringify({
        deliveryAddress: "Budget safety address"
      })
    }
  );

  if (
    overBudgetPreview.status !== 200 ||
    overBudgetPreview.payload.data.overBudget !== true
  ) {
    fail("Over-budget order was not identified");
  }

  const highValueToken = await createToken({
    diet: "veg",
    budget: 10_000
  });
  const highValueRestaurant =
    vegRestaurants[0];

  if (!highValueRestaurant) {
    fail("No restaurant for high-value test");
  }

  const highValueMenu = await request(
    `/api/restaurants/${highValueRestaurant.id}/menu`,
    { token: highValueToken }
  );

  if (highValueMenu.status !== 200) {
    fail("Unable to retrieve high-value test menu");
  }

  const highValueDish =
    highValueMenu.payload.data.dishes.find(
      (dish: { price: number }) =>
        dish.price > 100
    );

  if (!highValueDish) {
    fail("No high-value dish was available");
  }

  const highValueAdded = await request(
    "/api/cart/items",
    {
      token: highValueToken,
      method: "POST",
      body: JSON.stringify({
        dishId: highValueDish.id,
        quantity: 20
      })
    }
  );

  if (highValueAdded.status !== 200) {
    fail("Unable to add high-value dish");
  }

  const highValuePreview = await request(
    "/api/orders/preview",
    {
      token: highValueToken,
      method: "POST",
      body: JSON.stringify({
        deliveryAddress: "High-value safety address"
      })
    }
  );

  if (
    highValuePreview.status !== 200 ||
    highValuePreview.payload.data.total <= 2000 ||
    highValuePreview.payload.data
      .requiresHighValueConfirmation !== true
  ) {
    fail("High-value order was not identified");
  }

  const highValueConfirmation =
    highValuePreview.payload.data.confirmationId as string;
  const highValueRejected = await request(
    "/api/orders/place",
    {
      token: highValueToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId: highValueConfirmation,
        confirmHighValue: false
      })
    }
  );

  if (highValueRejected.status !== 400) {
    fail("High-value order bypassed confirmation");
  }

  const highValuePlaced = await request(
    "/api/orders/place",
    {
      token: highValueToken,
      method: "POST",
      body: JSON.stringify({
        confirmationId: highValueConfirmation,
        confirmHighValue: true
      })
    }
  );

  if (highValuePlaced.status !== 200) {
    fail("High-value order failed after confirmation");
  }

  const invalidToken = await request(
    "/api/cart",
    { token: "invalid-token" }
  );

  if (invalidToken.status !== 401) {
    fail("Invalid bearer token was accepted");
  }

  const malformed = await request(
    "/api/orders/preview",
    {
      token: userOneToken,
      method: "POST",
      body: "{"
    }
  );

  if (malformed.status !== 400) {
    fail("Malformed JSON was accepted");
  }

  const oversized = await request(
    "/api/orders/preview",
    {
      token: userOneToken,
      method: "POST",
      body: JSON.stringify({
        deliveryAddress: "x".repeat(40_000)
      })
    }
  );

  if (oversized.status !== 400) {
    fail("Oversized request was accepted");
  }

  let rateLimited = false;

  for (let index = 0; index < 31; index += 1) {
    const result = await request(
      "/api/eval/token",
      {
        method: "POST",
        body: JSON.stringify({
          diet: "veg",
          allergens: [],
          city: "Chennai",
          budget: 500
        })
      }
    );

    if (result.status === 429) {
      rateLimited = true;
    }
  }

  if (!rateLimited) {
    fail("Authentication endpoint was not rate-limited");
  }

  console.log(
    "Live API safety workflow passed."
  );
}

main().catch((error) => {
  console.error(
    error instanceof Error
      ? error.message
      : "Live API safety test failed"
  );
  process.exit(1);
});
