import type { Metadata } from "next";

import { AuthForm } from "@/app/auth/auth-form";

export const metadata: Metadata = { title: "Sign up · Business Platform" };

export default function SignUpPage() {
  return <AuthForm mode="signup" />;
}
