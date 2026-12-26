export const commerceApiUrl =
  process.env.COMMERCE_API_URL ??
  "http://localhost:4000";

export async function createEvaluationToken(
  profile: {
    diet?: "veg" | "nonveg" | "jain" | "eggetarian";
    allergens?: string[];
    city?: string;
    budget?: number;
  } = {}
): Promise<string> {
  const response = await fetch(
    `${commerceApiUrl}/api/eval/token`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        diet: profile.diet ?? "veg",
        allergens: profile.allergens ?? [],
        city: profile.city ?? "Chennai",
        budget: profile.budget ?? 500
      })
    }
  );

  const payload = await response.json();

  if (
    !response.ok ||
    typeof payload.token !== "string"
  ) {
    throw new Error(
      "Unable to create an evaluation token"
    );
  }

  return payload.token;
}

export async function apiRequest(
  path: string,
  options: {
    token?: string;
    method?: "GET" | "POST" | "PATCH";
    body?: unknown;
  } = {}
) {
  const response = await fetch(
    `${commerceApiUrl}${path}`,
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

  const payload = await response.json();

  return {
    status: response.status,
    payload
  };
}
