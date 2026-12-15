/**
 * Supabase connection settings. Both values are public and safe in the browser.
 * Read lazily (not at import time) so `next build` works without them.
 */
export function supabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url || !publishableKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. " +
        "Copy apps/web/.env.example to apps/web/.env.local and fill them in.",
    );
  }

  return { url, publishableKey };
}
