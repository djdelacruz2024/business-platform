import "server-only";

/**
 * Calls the FastAPI backend from the Next.js server with the signed-in user's access token.
 * Server-only: the token is never handled by browser code, and no CORS is involved.
 */
function apiUrl() {
  return (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");
}

export type ApiResult<T> =
  | { ok: true; status: number; data: T }
  // `fields`: for a 422, the request fields the backend refused.
  | { ok: false; status: number; error: string; fields?: string[] };

export async function apiRequest<T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  accessToken: string,
  body?: unknown,
  // Generous by default: the free backend host sleeps when idle and takes ~1 minute to wake.
  // The page shows a "Checking with the backend…" fallback meanwhile.
  timeoutMs = 60_000,
): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl()}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      error: `Couldn't reach the backend at ${apiUrl()}. Is it running?`,
    };
  }

  if (!response.ok) {
    const detail: unknown = await response
      .json()
      .then((json: { detail?: unknown }) => json.detail)
      .catch(() => null);
    return {
      ok: false,
      status: response.status,
      error: typeof detail === "string" ? detail : `The backend returned ${response.status} for ${path}.`,
      fields: refusedFields(detail),
    };
  }
  return { ok: true, status: response.status, data: (await response.json()) as T };
}

/** FastAPI's validation errors look like [{ loc: ["body", "phone"], msg: "…" }, …]. */
function refusedFields(detail: unknown): string[] | undefined {
  if (!Array.isArray(detail)) return undefined;
  return detail
    .map((item: { loc?: unknown[] }) => item?.loc?.[1])
    .filter((field): field is string => typeof field === "string");
}

export function apiGet<T>(path: string, accessToken: string) {
  return apiRequest<T>("GET", path, accessToken);
}
