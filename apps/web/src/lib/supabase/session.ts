import "server-only";

import { createClient } from "./server";

/**
 * The signed-in user's verified claims and access token, or null if nobody is signed in.
 * getClaims() verifies the token; the backend verifies it again on its own.
 *
 * In Server Components, call `await io()` first: getClaims() reads the clock (Date.now()).
 */
export async function getVerifiedSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) return null;

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return null;

  return { claims: data.claims, accessToken: session.access_token };
}
