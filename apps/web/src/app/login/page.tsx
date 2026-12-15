import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthForm } from "@/app/auth/auth-form";

export const metadata: Metadata = { title: "Sign in · Business Platform" };

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    // Reading searchParams happens at request time, so it streams in behind Suspense.
    <Suspense fallback={<AuthForm mode="login" />}>
      <LoginForm searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginForm({ searchParams }: Pick<PageProps<"/login">, "searchParams">) {
  const { error } = await searchParams;
  const notice =
    error === "confirmation"
      ? "That confirmation link is invalid or has expired. Try signing in, or sign up again."
      : undefined;

  return <AuthForm mode="login" notice={notice} />;
}
