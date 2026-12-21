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
  | { ok: false; status: number; error: string };

export async function apiRequest<T>(
  method: "GET" | "POST" | "PATCH",
  path: string,
  accessToken: string,
  body?: unknown,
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
      // Generous on purpose: the free backend host sleeps when idle and takes ~1 minute
      // to wake. The page shows a "Checking with the backend…" fallback meanwhile.
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return {
      ok: false,
      status: 0,
      error: `Couldn't reach the backend at ${apiUrl()}. Is it running?`,
    };
  }

  if (!response.ok) {
    const detail = await response
      .json()
      .then((json: { detail?: unknown }) => (typeof json.detail === "string" ? json.detail : null))
      .catch(() => null);
    return {
      ok: false,
      status: response.status,
      error: detail ?? `The backend returned ${response.status} for ${path}.`,
    };
  }
  return { ok: true, status: response.status, data: (await response.json()) as T };
}

export function apiGet<T>(path: string, accessToken: string) {
  return apiRequest<T>("GET", path, accessToken);
}
