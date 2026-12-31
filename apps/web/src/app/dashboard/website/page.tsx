import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Fragment, Suspense } from "react";

import { apiGet } from "@/lib/api";
import { getVerifiedSession } from "@/lib/supabase/session";

import type { Business } from "../business-fields";
import type { Website } from "../website-types";

export const metadata: Metadata = { title: "Website draft · Business Platform" };

export default function WebsitePreviewPage() {
  return (
    <main className="flex flex-1 flex-col">
      <div className="flex items-center justify-between gap-4 border-b border-amber-300 bg-amber-50 px-6 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <p>
          <span className="font-semibold">Draft preview.</span> Only you can see this page.
        </p>
        <Link href="/dashboard" className="font-medium underline underline-offset-4">
          Back to dashboard
        </Link>
      </div>
      <Suspense fallback={<p className="p-6 text-center text-zinc-500">Loading your draft…</p>}>
        <Preview />
      </Suspense>
    </main>
  );
}

async function Preview() {
  await io(); // getClaims() reads the clock; see the dashboard page.
  const session = await getVerifiedSession();
  if (!session) redirect("/login");

  const [business, website] = await Promise.all([
    apiGet<Business>("/business", session.accessToken),
    apiGet<Website>("/business/website", session.accessToken),
  ]);
  if (!business.ok || !website.ok) {
    const missing = website.status === 404 || business.status === 404;
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center">
        <p className={missing ? "text-zinc-600 dark:text-zinc-400" : "text-red-600 dark:text-red-400"}>
          {missing
            ? "There's no draft yet. Generate one from the dashboard."
            : (!business.ok && business.error) || (!website.ok && website.error)}
        </p>
      </div>
    );
  }

  // Keyed by user, like the dashboard, so nothing from one account lingers for the next.
  return (
    <Fragment key={session.claims.sub}>
      <SitePreview business={business.data} website={website.data} />
    </Fragment>
  );
}

/** One simple layout for every business, for now. All text is shown as plain text. */
function SitePreview({ business, website }: { business: Business; website: Website }) {
  const { draft } = website;
  const hasContact = business.phone || business.contact_email || business.address;

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-14 px-6 py-14">
      <header className="flex flex-col items-center gap-4 text-center">
        <p className="text-sm font-medium uppercase tracking-widest text-zinc-500">
          {business.name}
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{draft.headline}</h1>
        <p className="max-w-xl text-lg text-zinc-600 dark:text-zinc-400">{draft.tagline}</p>
        {hasContact && (
          <a
            href="#contact"
            className="mt-2 rounded-md bg-zinc-900 px-5 py-3 text-sm font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
          >
            {draft.call_to_action}
          </a>
        )}
      </header>

      <section className="flex flex-col gap-4">
        <h2 className="text-2xl font-semibold">About us</h2>
        {draft.about.map((paragraph, index) => (
          <p key={index} className="leading-7 text-zinc-700 dark:text-zinc-300">
            {paragraph}
          </p>
        ))}
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {draft.highlights.map((highlight, index) => (
          <div key={index} className="rounded-lg border border-zinc-200 p-5 dark:border-zinc-800">
            <h3 className="font-semibold">{highlight.title}</h3>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">{highlight.text}</p>
          </div>
        ))}
      </section>

      <section id="contact" className="flex flex-col items-center gap-3 text-center">
        <h2 className="text-2xl font-semibold">{draft.call_to_action}</h2>
        {hasContact ? (
          <ul className="flex flex-col gap-1 text-zinc-700 dark:text-zinc-300">
            {business.phone && (
              <li>
                <a href={`tel:${business.phone.replace(/[^0-9+]/g, "")}`} className="underline underline-offset-4">
                  {business.phone}
                </a>
              </li>
            )}
            {business.contact_email && (
              <li>
                <a href={`mailto:${business.contact_email}`} className="underline underline-offset-4">
                  {business.contact_email}
                </a>
              </li>
            )}
            {business.address && <li>{business.address}</li>}
          </ul>
        ) : (
          <p className="text-sm text-zinc-500">
            Add a phone number, email or address on the dashboard to show contact details here.
          </p>
        )}
      </section>
    </article>
  );
}
