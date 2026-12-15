import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-4xl font-semibold tracking-tight">Business Platform</h1>
      <p className="max-w-md text-lg text-zinc-600 dark:text-zinc-400">
        AI-powered websites and business management for small business owners.
      </p>
      <div className="mt-2 flex gap-3">
        <Link
          href="/signup"
          className="rounded-md bg-zinc-900 px-4 py-2 font-medium text-white dark:bg-zinc-100 dark:text-zinc-900"
        >
          Sign up
        </Link>
        <Link
          href="/login"
          className="rounded-md border border-zinc-300 px-4 py-2 font-medium dark:border-zinc-700"
        >
          Sign in
        </Link>
      </div>
      <p className="text-sm text-zinc-500">Under construction.</p>
    </main>
  );
}
