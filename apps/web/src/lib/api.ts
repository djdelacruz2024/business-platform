import "server-only";

/**
 * Calls the FastAPI backend from the Next.js server with the signed-in user's access token.
 * Server-only: the token is never handled by browser code, and no CORS is involved.
 */
function apiUrl() {
  return (process.env.API_URL ?? "http://localhost:8000").replace(/\/$/, "");
}

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string };

export async function apiGet<T>(path: string, accessToken: string): Promise<ApiResult<T>> {
  let response: Response;
  try {
    response = await fetch(`${apiUrl()}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
      // Generous on purpose: the free backend host sleeps when idle and takes ~1 minute
      // to wake. The page shows a "Checking with the backend…" fallback meanwhile.
      signal: AbortSignal.timeout(60_000),
    });
  } catch {
    return { ok: false, error: `Couldn't reach the backend at ${apiUrl()}. Is it running?` };
  }

  if (!response.ok) {
    return { ok: false, error: `The backend returned ${response.status} for ${path}.` };
  }
  return { ok: true, data: (await response.json()) as T };
}
