import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Fragment, Suspense } from "react";

import { signOut } from "@/app/auth/actions";
import { apiGet } from "@/lib/api";
import { getVerifiedSession } from "@/lib/supabase/session";

import { BusinessDetailsForm, CreateBusinessForm } from "./business-form";
import type { Business } from "./business-fields";
import { GenerateWebsiteButton } from "./website-section";
import type { Website } from "./website-types";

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
        <CreateBusinessForm key="create" />
      </>
    );
  }
  if (!result.ok) {
    return <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>;
  }
  return (
    <>
      <p className="text-xl font-medium">{result.data.name}</p>
      <BusinessDetailsForm key="details" business={result.data} />
      <div className="mt-2 flex w-full flex-col items-center gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <h3 className="font-semibold">Your website</h3>
        <Suspense fallback={<p className="text-sm text-zinc-500">Loading your website…</p>}>
          <WebsiteSection accessToken={accessToken} business={result.data} />
        </Suspense>
      </div>
    </>
  );
}

/** GET /business/website: the AI-written draft, if there is one. */
async function WebsiteSection({ accessToken, business }: { accessToken: string; business: Business }) {
  const result = await apiGet<Website>("/business/website", accessToken);
  if (!result.ok && result.status !== 404) {
    return <p className="text-sm text-red-600 dark:text-red-400">{result.error}</p>;
  }
  const draft = result.ok ? result.data.draft : null;
  // The backend needs a type of business to write for.
  const generate = business.business_type ? (
    <GenerateWebsiteButton key={draft ? "regenerate" : "generate"} hasDraft={Boolean(draft)} />
  ) : (
    <p className="text-sm text-zinc-600 dark:text-zinc-400">
      Add a type of business above, then AI can write your website.
    </p>
  );

  if (!draft) {
    return (
      <>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          AI writes a first draft from your details. Drafts are private.
        </p>
        {generate}
      </>
    );
  }
  return (
    <>
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        Draft ready: &ldquo;{draft.headline}&rdquo;. It isn&apos;t public.
      </p>
      <Link href="/dashboard/website" className="text-sm font-medium underline underline-offset-4">
        Preview draft
      </Link>
      {generate}
    </>
  );
}
