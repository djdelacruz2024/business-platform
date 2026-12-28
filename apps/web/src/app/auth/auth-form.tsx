"use client";

import Link from "next/link";
import { useActionState, type ReactNode } from "react";

import { signIn, signUp } from "./actions";

const copy = {
  login: {
    title: "Sign in",
    submit: "Sign in",
    pending: "Signing in…",
    switchText: "No account yet?",
    switchLink: { href: "/signup", label: "Sign up" },
    passwordAutocomplete: "current-password",
  },
  signup: {
    title: "Create your account",
    submit: "Sign up",
    pending: "Creating account…",
    switchText: "Already have an account?",
    switchLink: { href: "/login", label: "Sign in" },
    passwordAutocomplete: "new-password",
  },
} as const;

export function AuthForm({ mode, notice }: { mode: "login" | "signup"; notice?: ReactNode }) {
  const [state, action, pending] = useActionState(mode === "login" ? signIn : signUp, undefined);
  const text = copy[mode];

  return (
    <main className="flex flex-1 items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <h1 className="mb-6 text-2xl font-semibold tracking-tight">{text.title}</h1>

        {state?.message ? (
          <p role="status" className="rounded-md bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-200">
            {state.message}
          </p>
        ) : (
          <form action={action} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-sm font-medium">
              Email
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                className="rounded-md border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Password
              <input
                name="password"
                type="password"
                autoComplete={text.passwordAutocomplete}
                required
                className="rounded-md border border-zinc-300 px-3 py-2 font-normal dark:border-zinc-700 dark:bg-zinc-900"
              />
            </label>

            {state?.error ? (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {state.error}
              </p>
            ) : (
              notice
            )}

            <button
              type="submit"
              disabled={pending}
              className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
            >
              {pending ? text.pending : text.submit}
            </button>
          </form>
        )}

        <p className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">
          {text.switchText}{" "}
          <Link href={text.switchLink.href} className="font-medium underline">
            {text.switchLink.label}
          </Link>
        </p>
      </div>
    </main>
  );
}
