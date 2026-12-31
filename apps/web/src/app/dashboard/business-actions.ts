"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { apiRequest } from "@/lib/api";
import { getVerifiedSession } from "@/lib/supabase/session";

import { BUSINESS_FIELDS, type FieldName } from "./business-fields";

export type BusinessFormState =
  | {
      error?: string;
      fieldErrors?: Partial<Record<FieldName, string>>;
      // What was submitted, so a refused form keeps what the owner typed.
      values?: Partial<Record<FieldName, string>>;
      saved?: boolean;
    }
  | undefined;

const NAME_ERROR = BUSINESS_FIELDS[0].invalid;

async function accessToken() {
  const session = await getVerifiedSession();
  if (!session) redirect("/login");
  return session.accessToken;
}

export async function createBusiness(
  _prev: BusinessFormState,
  formData: FormData,
): Promise<BusinessFormState> {
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 100) return { error: NAME_ERROR };

  const result = await apiRequest("POST", "/business", await accessToken(), { name });
  if (!result.ok) {
    return { error: result.status === 422 ? NAME_ERROR : result.error };
  }

  refresh(); // Re-render the dashboard with the new business.
  return undefined;
}

/** Saves the name and every detail. A blank detail clears it. */
export async function saveBusinessDetails(
  _prev: BusinessFormState,
  formData: FormData,
): Promise<BusinessFormState> {
  const values = Object.fromEntries(
    BUSINESS_FIELDS.map(({ name }) => [name, String(formData.get(name) ?? "")]),
  ) as Record<FieldName, string>;

  const result = await apiRequest("PATCH", "/business", await accessToken(), values);
  if (!result.ok) {
    if (result.status === 422 && result.fields?.length) {
      const fieldErrors = Object.fromEntries(
        BUSINESS_FIELDS.filter(({ name }) => result.fields?.includes(name)).map((field) => [
          field.name,
          field.invalid,
        ]),
      );
      return { fieldErrors, values };
    }
    return { error: result.error, values };
  }

  refresh(); // Re-render the dashboard with the saved details.
  return { saved: true };
}
