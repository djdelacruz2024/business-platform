import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthForm } from "@/app/auth/auth-form";

export const metadata: Metadata = { title: "Sign in · Business Platform" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <AuthForm
      mode="login"
      notice={
        // Reading searchParams happens at request time, so it streams in behind Suspense. Only
        // the notice does: a streamed form would replace this one and wipe what was typed.
        <Suspense fallback={null}>
          <ConfirmationNotice searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}

async function ConfirmationNotice({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  if (error !== "confirmation") return null;

  return (
    <p role="alert" className="text-sm text-red-600 dark:text-red-400">
      That confirmation link is invalid or has expired. Try signing in, or sign up again.
    </p>
  );
}
