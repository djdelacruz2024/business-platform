import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { createClient } from "@/lib/supabase/server";

/**
 * Target of the link in Supabase's confirmation email. Handles both link styles:
 * - `?code=…`: the default email template (PKCE). Works in the browser that signed up.
 * - `?token_hash=…&type=…`: a custom template. Works in any browser.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  const tokenHash = params.get("token_hash");
  const type = params.get("type") as EmailOtpType | null;

  const supabase = await createClient();
  let error: unknown = new Error("Missing confirmation parameters");

  if (code) {
    ({ error } = await supabase.auth.exchangeCodeForSession(code));
  } else if (tokenHash && type) {
    ({ error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type }));
  }

  const destination = error ? "/login?error=confirmation" : "/dashboard";
  return NextResponse.redirect(new URL(destination, request.url));
}
