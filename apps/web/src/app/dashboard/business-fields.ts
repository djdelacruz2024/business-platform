/**
 * The business fields the dashboard edits, shared by the form and its Server Action.
 * The backend and the database decide what's valid; `invalid` is only the friendly message.
 */
export type Business = {
  id: string;
  name: string;
  business_type: string | null;
  description: string | null;
  phone: string | null;
  contact_email: string | null;
  address: string | null;
  created_at: string;
  updated_at: string;
};

export type FieldName = "name" | "business_type" | "description" | "phone" | "contact_email" | "address";

export type Field = {
  name: FieldName;
  label: string;
  maxLength: number;
  invalid: string;
  multiline?: boolean;
  inputMode?: "tel" | "email";
  required?: boolean;
};

export const BUSINESS_FIELDS: Field[] = [
  {
    name: "name",
    label: "Business name",
    maxLength: 100,
    required: true,
    invalid: "Enter a name between 1 and 100 characters.",
  },
  {
    name: "business_type",
    label: "Type of business",
    maxLength: 60,
    invalid: "Use 60 characters or fewer.",
  },
  {
    name: "description",
    label: "Short description",
    maxLength: 500,
    multiline: true,
    invalid: "Use 500 characters or fewer.",
  },
  {
    name: "phone",
    label: "Phone",
    maxLength: 30,
    inputMode: "tel",
    invalid: "Enter a phone number with at least 7 digits, using only numbers, spaces and + ( ) . -",
  },
  {
    name: "contact_email",
    label: "Contact email",
    maxLength: 254,
    inputMode: "email",
    invalid: "Enter an email address like hello@example.com.",
  },
  {
    name: "address",
    label: "Address",
    maxLength: 200,
    invalid: "Use 200 characters or fewer.",
  },
];
