import type { Metadata } from "next";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { Fragment, Suspense } from "react";

import { signOut } from "@/app/auth/actions";
import { apiGet } from "@/lib/api";
import { getVerifiedSession } from "@/lib/supabase/session";

import { BusinessForm } from "./business-form";

export const metadata: Metadata = { title: "Dashboard · Business Platform" };

type Business = { id: string; name: string; created_at: string; updated_at: string };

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
  const session = await getVerifiedSession();
  if (!session) redirect("/login");

  // Next.js keeps pages (and typed input) alive across navigations, including sign-out.
  // Keying by user ID starts fresh for each account, so one user's input never shows to another.
  return (
    <Fragment key={session.claims.sub}>
      <p className="text-zinc-600 dark:text-zinc-400">
        Signed in as <span className="font-medium">{session.claims.email}</span>
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Checking with the backend…</p>}>
        <BackendCheck accessToken={session.accessToken} />
      </Suspense>
      <section className="mt-4 flex w-full max-w-sm flex-col items-center gap-3 rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
        <h2 className="text-lg font-semibold">Your business</h2>
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading your business…</p>}>
          <BusinessSection accessToken={session.accessToken} />
        </Suspense>
      </section>
      <form action={signOut}>
        <button
          type="submit"
          className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium dark:border-zinc-700"
        >
          Sign out
        </button>
      </form>
    </Fragment>
  );
}

/** GET /me: the backend confirms who the token belongs to. */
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

/** GET /business: the owner's business (stored in Postgres, protected by row-level security). */
async function BusinessSection({ accessToken }: { accessToken: string }) {
  const result = await apiGet<Business>("/business", accessToken);

  if (!result.ok && result.status === 404) {
    return (
      <>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          You haven&apos;t set up your business yet.
        </p>
        <BusinessForm key="create" mode="create" />
      </>
    );
  }
  if (!result.ok) {
    return <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>;
  }
  return (
    <>
      <p className="text-xl font-medium">{result.data.name}</p>
      <BusinessForm key="rename" mode="rename" currentName={result.data.name} />
    </>
  );
}
