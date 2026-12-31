import { randomUUID } from "node:crypto";

import { expect, test, type Page } from "@playwright/test";

// The fake Supabase accepts any email with this password.
const PASSWORD = "correct-password";

const newEmail = () => `${randomUUID()}@example.com`;

// Next.js keeps earlier pages hidden in the DOM. Role locators skip hidden elements; password
// inputs have no role, so that one filters by visibility.
const emailInput = (page: Page) => page.getByRole("textbox", { name: "Email" });
const passwordInput = (page: Page) => page.getByLabel("Password").filter({ visible: true });
const createInput = (page: Page) => page.getByRole("textbox", { name: "Business name" });
// The create form and the details form both label their name box "Business name".
const nameInput = createInput;
const detailsInput = (page: Page, label: string) => page.getByRole("textbox", { name: label });
const saveDetails = (page: Page) => page.getByRole("button", { name: "Save details" }).click();

/** Fills in the sign-in form on the current page, without loading a new one. */
async function submitSignIn(page: Page, email: string, password = PASSWORD) {
  await emailInput(page).fill(email);
  await passwordInput(page).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

async function signIn(page: Page, email: string) {
  await submitSignIn(page, email);
  await expect(page).toHaveURL("/dashboard");
  await expect(page.getByText(`Signed in as ${email}`)).toBeVisible();
}

async function signOut(page: Page) {
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/login");
  await expect(emailInput(page)).toBeVisible();
}

async function createBusiness(page: Page, name: string) {
  await createInput(page).fill(name);
  await page.getByRole("button", { name: "Create business" }).click();
  await expect(page.getByText(name, { exact: true })).toBeVisible();
}

test("signed-out visitors are sent to sign-in", async ({ page }) => {
  await page.goto("/dashboard");

  await expect(page).toHaveURL("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});

test("a wrong password shows an error", async ({ page }) => {
  await page.goto("/login");
  await submitSignIn(page, newEmail(), "wrong-password");

  await expect(page.getByText("Invalid login credentials")).toBeVisible();
  await expect(page).toHaveURL("/login");
});

test("the sign-in page has a single form", async ({ request }) => {
  // A second, streamed copy would replace the first and wipe anything typed early.
  const html = await (await request.get("/login")).text();

  expect(html.match(/<form/g)).toHaveLength(1);
});

test("an expired confirmation link is explained", async ({ page }) => {
  await page.goto("/login?error=confirmation");

  await expect(page.getByText("That confirmation link is invalid or has expired.")).toBeVisible();
});

test("an owner creates a business and fills in its details", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, newEmail());
  await createBusiness(page, "Bobs Burgers");

  const details = {
    "Business name": "Bobs Better Burgers",
    "Type of business": "Restaurant",
    "Short description": "Family burgers since 2010.",
    Phone: "(915) 555-0123",
    "Contact email": "hello@bobs.example",
    Address: "123 Main St, El Paso, TX",
  };
  for (const [label, value] of Object.entries(details)) {
    await detailsInput(page, label).fill(value);
  }
  await saveDetails(page);
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();
  await expect(page.getByText("Bobs Better Burgers", { exact: true })).toBeVisible();

  await page.reload();
  for (const [label, value] of Object.entries(details)) {
    await expect(detailsInput(page, label)).toHaveValue(value);
  }
});

test("clearing a detail removes it", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, newEmail());
  await createBusiness(page, "Bobs Burgers");
  await detailsInput(page, "Phone").fill("915 555 0123");
  await saveDetails(page);
  await expect(page.getByRole("status").filter({ hasText: "Saved." })).toBeVisible();

  await detailsInput(page, "Phone").fill("");
  await saveDetails(page);
  await page.reload();

  await expect(detailsInput(page, "Phone")).toHaveValue("");
});

test("an invalid email is refused and the form keeps what was typed", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, newEmail());
  await createBusiness(page, "Bobs Burgers");

  await detailsInput(page, "Phone").fill("915 555 0123");
  await detailsInput(page, "Contact email").fill("not-an-email");
  await saveDetails(page);

  await expect(page.getByText("Enter an email address like hello@example.com.")).toBeVisible();
  await expect(detailsInput(page, "Contact email")).toHaveAccessibleDescription(
    "Enter an email address like hello@example.com.",
  );
  await expect(detailsInput(page, "Phone")).toHaveValue("915 555 0123");
  await expect(detailsInput(page, "Contact email")).toHaveValue("not-an-email");

  await page.reload(); // Nothing was saved.
  await expect(detailsInput(page, "Phone")).toHaveValue("");
});

test("a business name of only spaces is refused", async ({ page }) => {
  await page.goto("/login");
  await signIn(page, newEmail());
  await createInput(page).fill("   ");
  await page.getByRole("button", { name: "Create business" }).click();

  await expect(page.getByText("Enter a name between 1 and 100 characters.")).toBeVisible();
});

// No page.goto() or reload between accounts: a full page load would hide these bugs.
test.describe("switching accounts in the same tab", () => {
  /**
   * Signs in as the next person at a human pace. The pause matters: without the fix, text only
   * carries over reliably when some time passes between signing out and signing in.
   */
  async function switchTo(page: Page, email: string) {
    await signOut(page);
    await page.waitForTimeout(1500);
    await signIn(page, email);
  }

  test("a saved business name doesn't carry over", async ({ page }) => {
    await page.goto("/login");
    await signIn(page, newEmail());
    await createBusiness(page, "Bobs Burgers");
    await switchTo(page, newEmail());

    await expect(createInput(page)).toHaveValue("");
    await expect(page.getByText("Bobs Burgers").filter({ visible: true })).toHaveCount(0);
  });

  test("unsaved edits don't carry over", async ({ page }) => {
    const alice = newEmail();
    await page.goto("/login");
    await signIn(page, alice);
    await createBusiness(page, "Alices Salon");
    await switchTo(page, newEmail());
    await createBusiness(page, "Bobs Burgers");
    await nameInput(page).fill("Bobs secret plan");
    await detailsInput(page, "Phone").fill("915 555 0199");
    await switchTo(page, alice);

    await expect(nameInput(page)).toHaveValue("Alices Salon");
    await expect(detailsInput(page, "Phone")).toHaveValue("");
  });

  test("the sign-in form is empty after signing out", async ({ page }) => {
    await page.goto("/login");
    await signIn(page, newEmail());
    await signOut(page);

    await expect(emailInput(page)).toHaveValue("");
    await expect(passwordInput(page)).toHaveValue("");
  });
});
