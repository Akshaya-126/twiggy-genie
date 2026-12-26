export type CommerceApiResponse = Record<string, unknown>;

export class CommerceApiError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CommerceApiError";
  }
}

function isRecord(value: unknown): value is CommerceApiResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function getResponseMessage(payload: unknown): string | null {
  if (
    typeof payload === "object" &&
    payload !== null &&
    "message" in payload &&
    typeof payload.message === "string"
  ) {
    return payload.message;
  }

  return null;
}

function getApiBaseUrl(): string {
  return (
    process.env.COMMERCE_API_URL ?? "http://localhost:4000"
  ).replace(/\/+$/, "");
}

export async function callCommerceApi(
  token: string,
  path: string,
  options: {
    method?: "GET" | "POST";
    body?: Record<string, unknown>;
  } = {}
): Promise<CommerceApiResponse> {
  let response: Response;

  try {
    response = await fetch(`${getApiBaseUrl()}${path}`, {
      method: options.method ?? "GET",
      headers: {
        authorization: `Bearer ${token}`,
        ...(options.body
          ? { "content-type": "application/json" }
          : {})
      },
      ...(options.body
        ? { body: JSON.stringify(options.body) }
        : {})
    });
  } catch {
    throw new CommerceApiError(
      "Unable to reach the Commerce API"
    );
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    throw new CommerceApiError(
      "The Commerce API returned an invalid response"
    );
  }

  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      throw new CommerceApiError(
        "Invalid or expired bearer token"
      );
    }

    if (response.status >= 500) {
      throw new CommerceApiError(
        "The Commerce API is temporarily unavailable"
      );
    }

    throw new CommerceApiError(
      getResponseMessage(payload) ??
        `Commerce API request failed (${response.status})`
    );
  }

  if (!isRecord(payload)) {
    throw new CommerceApiError(
      "The Commerce API returned an invalid response"
    );
  }

  if (
    "success" in payload &&
    payload.success === false
  ) {
    throw new CommerceApiError(
      getResponseMessage(payload) ??
        "The Commerce API request failed"
    );
  }

  return payload;
}
