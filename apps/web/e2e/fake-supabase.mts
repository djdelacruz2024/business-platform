/**
 * A tiny in-memory stand-in for Supabase, used only by the browser tests.
 *
 * It covers just what the app calls: password sign-in, sign-out, the public signing keys and
 * the `businesses`, `websites` and `website_generations` tables. Tokens are really signed (ES256), so the frontend and backend verify
 * them as usual. It only imitates row-level security, so it can't prove the real policies work.
 *
 * Any email signs in with PASSWORD, so each test can use its own new accounts.
 */
import { generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { createServer, type IncomingMessage } from "node:http";

const PORT = Number(process.env.PORT);
const PUBLISHABLE_KEY = process.env.PUBLISHABLE_KEY;
const ISSUER = `http://127.0.0.1:${PORT}/auth/v1`;
const KEY_ID = "test-key";
const PASSWORD = "correct-password"; // Must match app.spec.ts.

// The columns signed-in users may write, matching the migrations' column grants.
const INSERTABLE = ["name"];
const UPDATABLE = ["name", "business_type", "description", "phone", "contact_email", "address"];

type Business = Record<string, string | null> & { owner_id: string };
type Reply = { status: number; body?: unknown };

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const userIds = new Map<string, string>(); // email -> user ID
const businesses = new Map<string, Business>(); // owner ID -> business
const websites = new Map<string, Record<string, unknown>>(); // business ID -> website
const generations: { businessId: string; at: number }[] = [];
const DAILY_LIMIT = 5; // Matches the migration's limit_website_generations().

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

function createSession(email: string) {
  const id = userIds.get(email) ?? randomUUID();
  userIds.set(email, id);

  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: ISSUER,
    sub: id,
    aud: "authenticated",
    role: "authenticated",
    email,
    iat: now,
    exp: now + 3600,
  };
  const unsigned = `${encode({ alg: "ES256", typ: "JWT", kid: KEY_ID })}.${encode(claims)}`;
  const signature = sign("sha256", Buffer.from(unsigned), {
    key: privateKey,
    dsaEncoding: "ieee-p1363",
  }).toString("base64url");

  return {
    access_token: `${unsigned}.${signature}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: claims.exp,
    refresh_token: randomUUID(),
    user: { id, aud: "authenticated", role: "authenticated", email },
  };
}

/** The user ID in a token this server signed, or null. */
function userIdFrom(request: IncomingMessage): string | null {
  const [header, payload, signature] = (request.headers.authorization ?? "")
    .replace(/^Bearer /, "")
    .split(".");
  if (!header || !payload || !signature) return null;

  const valid = verify(
    "sha256",
    Buffer.from(`${header}.${payload}`),
    { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(signature, "base64url"),
  );
  return valid ? JSON.parse(Buffer.from(payload, "base64url").toString()).sub : null;
}

async function readJson(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(chunk as Buffer);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
}

/**
 * The businesses table. As with the real policies, a user only ever reaches their own row, and
 * may only write the granted columns. (Check constraints aren't imitated: the backend's
 * validation is what the browser tests exercise.)
 */
function handleBusinesses(
  method: string | undefined,
  userId: string,
  body: Record<string, string | null>,
): Reply {
  const own = businesses.get(userId);
  const now = new Date().toISOString();
  const allowed = method === "POST" ? INSERTABLE : UPDATABLE;
  const refused = Object.keys(body).filter((column) => !allowed.includes(column));
  if (refused.length) {
    return { status: 401, body: { code: "42501", message: `permission denied: ${refused}` } };
  }

  if (method === "GET") return { status: 200, body: own ? [own] : [] };
  if (method === "POST") {
    if (own) return { status: 409, body: { code: "23505", message: "duplicate key value" } };
    const details = Object.fromEntries(UPDATABLE.map((column) => [column, null]));
    const created = { ...details, ...body, id: randomUUID(), owner_id: userId, created_at: now, updated_at: now };
    businesses.set(userId, created);
    return { status: 201, body: [created] };
  }
  if (method === "PATCH") {
    if (!own) return { status: 200, body: [] };
    const updated = { ...own, ...body, updated_at: now };
    businesses.set(userId, updated);
    return { status: 200, body: [updated] };
  }
  return { status: 405 };
}

/** The caller's own business ID, if the request names it (row-level security, imitated). */
function ownBusinessId(userId: string, businessId: unknown): string | null {
  const own = businesses.get(userId);
  return own && own.id === businessId ? own.id : null;
}

/** websites: read, create and update the caller's own draft. */
function handleWebsites(
  method: string | undefined,
  userId: string,
  url: URL,
  body: Record<string, unknown>,
): Reply {
  const filter = url.searchParams.get("business_id")?.replace(/^eq\./, "");
  if (method === "GET") {
    const id = ownBusinessId(userId, filter);
    const website = id ? websites.get(id) : undefined;
    return { status: 200, body: website ? [website] : [] };
  }
  if (method === "POST") {
    const id = ownBusinessId(userId, body.business_id);
    if (!id) return { status: 403, body: { code: "42501", message: "row-level security" } };
    if (websites.has(id)) return { status: 409, body: { code: "23505" } };
    const created = { ...body, id: randomUUID(), updated_at: new Date().toISOString() };
    websites.set(id, created);
    return { status: 201, body: [created] };
  }
  if (method === "PATCH") {
    const id = ownBusinessId(userId, filter);
    const website = id ? websites.get(id) : undefined;
    if (!id || !website) return { status: 200, body: [] };
    const updated = { ...website, ...body, updated_at: new Date().toISOString() };
    websites.set(id, updated);
    return { status: 200, body: [updated] };
  }
  return { status: 405 };
}

/** website_generations: log a generation, refusing past the daily limit like the trigger. */
function handleGenerations(method: string | undefined, userId: string, body: Record<string, unknown>): Reply {
  if (method !== "POST") return { status: 405 };
  const id = ownBusinessId(userId, body.business_id);
  if (!id) return { status: 403, body: { code: "42501", message: "row-level security" } };
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  if (generations.filter((g) => g.businessId === id && g.at > dayAgo).length >= DAILY_LIMIT) {
    return { status: 429, body: { code: "PT429", message: "Daily website generation limit reached." } };
  }
  generations.push({ businessId: id, at: Date.now() });
  return { status: 201, body: [] };
}

async function handle(request: IncomingMessage): Promise<Reply> {
  const url = new URL(request.url ?? "/", ISSUER);
  const route = `${request.method} ${url.pathname}`;

  if (route === "GET /health") return { status: 200, body: { status: "ok" } };
  if (route === "GET /auth/v1/.well-known/jwks.json") {
    const jwk = publicKey.export({ format: "jwk" });
    return { status: 200, body: { keys: [{ ...jwk, kid: KEY_ID, alg: "ES256", use: "sig" }] } };
  }

  // Like Supabase, everything else needs the project's key.
  if (request.headers.apikey !== PUBLISHABLE_KEY) {
    return { status: 401, body: { message: "Invalid API key" } };
  }

  if (route === "POST /auth/v1/token" && url.searchParams.get("grant_type") === "password") {
    const { email, password } = await readJson(request);
    if (password !== PASSWORD) {
      return {
        status: 400,
        body: { error_code: "invalid_credentials", msg: "Invalid login credentials" },
      };
    }
    return { status: 200, body: createSession(email) };
  }
  if (route === "POST /auth/v1/logout") return { status: 204 };

  if (url.pathname === "/rest/v1/businesses") {
    const userId = userIdFrom(request);
    if (!userId) return { status: 401, body: { code: "42501", message: "permission denied" } };
    return handleBusinesses(request.method, userId, await readJson(request));
  }
  if (url.pathname === "/rest/v1/websites" || url.pathname === "/rest/v1/website_generations") {
    const userId = userIdFrom(request);
    if (!userId) return { status: 401, body: { code: "42501", message: "permission denied" } };
    const body = await readJson(request);
    return url.pathname.endsWith("websites")
      ? handleWebsites(request.method, userId, url, body)
      : handleGenerations(request.method, userId, body);
  }

  // Loud on purpose: the app started calling something this fake doesn't cover yet.
  console.error(`fake-supabase: no handler for ${route}${url.search}`);
  return { status: 404, body: { message: `No fake for ${route}` } };
}

createServer(async (request, response) => {
  const { status, body } = await handle(request).catch((error): Reply => {
    console.error("fake-supabase:", error);
    return { status: 500, body: { message: String(error) } };
  });
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}).listen(PORT, "127.0.0.1");
