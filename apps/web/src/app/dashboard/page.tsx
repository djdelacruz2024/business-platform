import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { signOut } from "@/app/auth/actions";
import { apiGet } from "@/lib/api";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Dashboard · Business Platform" };

export default function DashboardPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
      {/* The signed-in user is read per request, so it streams in behind Suspense. */}
      <Suspense fallback={<p className="text-zinc-500">Loading…</p>}>
        <SignedInUser />
      </Suspense>
    </main>
  );
}

async function SignedInUser() {
  // getClaims() reads the clock (Date.now()) to check token expiry. io() keeps this
  // out of prerendering, including Partial Prefetching's prerender with cookies.
  await io();

  // Check again here: the proxy's redirect is a convenience, not the security boundary.
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // The access token just verified above; the backend verifies it again on its own.
  const {
    data: { session },
  } = await supabase.auth.getSession();

  return (
    <>
      <p className="text-zinc-600 dark:text-zinc-400">
        Signed in as <span className="font-medium">{data.claims.email}</span>
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Checking with the backend…</p>}>
        {session ? (
          <BackendCheck accessToken={session.access_token} />
        ) : (
          <p className="text-sm text-red-600 dark:text-red-400">No session token to send.</p>
        )}
      </Suspense>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
        >
          Sign out
        </button>
      </form>
    </>
  );
}

/** First authenticated call to the FastAPI backend: GET /me with the user's access token. */
async function BackendCheck({ accessToken }: { accessToken: string }) {
  const result = await apiGet<{ id: string; email: string | null }>("/me", accessToken);

  if (!result.ok) {
    return <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>;
  }
  return (
    <p className="text-sm text-green-700 dark:text-green-400">
      Backend confirms: user <code className="font-mono">{result.data.id}</code>
    </p>
  );
}
