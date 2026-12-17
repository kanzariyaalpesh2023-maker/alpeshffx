/*
  The server side of the admin panel: login with GitHub, read the content, publish it.

  Only one GitHub account gets in (OWNER). The access it gives us covers only this one
  repository (a GitHub App that is installed nowhere else), never reaches the browser's
  JavaScript, and ends after 8 hours. Publishing makes one commit; Vercel then puts it live.

  Set in Vercel → Settings → Environment Variables:
    GITHUB_CLIENT_ID, GITHUB_CLIENT_SECRET   from the GitHub App
  A new client secret logs every device out.
*/
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, timingSafeEqual } from "node:crypto";
import { CONTENT, PAGES, changes, check, clean, isPath, paths, render, write } from "../../admin/site.mjs";

const env = process.env;
const OWNER = 342816182; // the account's fixed number: a name can change hands, this cannot
const REPO = "kanzariyaalpesh2023-maker/alpeshffx";
// The live site writes to main. A test version of the site writes to its own branch.
const BRANCH = env.VERCEL_ENV === "preview" ? env.VERCEL_GIT_COMMIT_REF : "main";
const WHERE = env.ADMIN_LOCAL ? "local" : env.VERCEL_ENV === "preview" ? "test" : "live";
const WEB = env.GITHUB_WEB || "https://github.com", API = env.GITHUB_API || "https://api.github.com";
const HOURS = 8;

// Something to tell the panel: a status, words, and sometimes more
class Stop extends Error {
  constructor(status, text, more = {}) { super(text); Object.assign(this, { status, more }); }
}
const json = (status, body, headers = {}) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", ...headers } });
function go(to, cookies = []) {
  const headers = new Headers({ location: String(to), "cache-control": "no-store", "referrer-policy": "no-referrer" });
  for (const c of cookies) headers.append("set-cookie", c);
  return new Response(null, { status: 302, headers });
}

// ── Cookies: sealed, so they cannot be read or changed outside this file ──
const SESSION = "admin", LOGIN = "admin-login";
const key = () => Buffer.from(hkdfSync("sha256", env.GITHUB_CLIENT_SECRET, "alpeshffx.info", "admin panel", 32));
function seal(data) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(data), "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64url");
}
function unseal(value, use) {
  try {
    const raw = Buffer.from(value, "base64url");
    const d = createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(raw.subarray(12, 28));
    const data = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString("utf8"));
    return data.use === use && data.until > Date.now() ? data : null;
  } catch { return null; }
}
const cookie = (name, value, seconds, same) => `${name}=${value}; Path=/api/admin; Max-Age=${seconds}; HttpOnly; Secure; SameSite=${same}`;
const read = (request, name) => (request.headers.get("cookie") || "").split(/; */).find((c) => c.startsWith(name + "="))?.slice(name.length + 1);

function origin(request) {
  const url = new URL(request.url, "https://www.alpeshffx.info");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host") || url.host;
  const how = request.headers.get("x-forwarded-proto")?.split(",")[0] || url.protocol.slice(0, -1);
  return `${how}://${host}`;
}

// ── GitHub ──
async function github(access, path, { method = "GET", body } = {}) {
  let r;
  try {
    r = await fetch(API + path, {
      method,
      headers: { authorization: `Bearer ${access}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "site-admin", ...(body && { "content-type": "application/json" }) },
      body: body && JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
  } catch { throw new Stop(502, "GitHub did not answer. Try again in a moment."); }
  if (r.ok) return r.status === 204 ? null : r.json();
  if (r.status === 401) throw new Stop(401, "Log in again.");
  if (r.status === 429 || (r.status === 403 && (r.headers.get("retry-after") || r.headers.get("x-ratelimit-remaining") === "0"))) {
    throw new Stop(429, "GitHub needs a short break.", { wait: Math.min(90, Number(r.headers.get("retry-after")) || 30) });
  }
  if (method !== "GET" && (r.status === 403 || r.status === 404)) throw new Stop(409, "The panel may not change the website's repository yet. Install its GitHub App there.", { install: true });
  const error = new Stop(502, `GitHub said no (${r.status}).`);
  error.github = r.status;
  throw error;
}
const repo = (session, path, options) => github(session.access, `/repos/${REPO}${path}`, options);
const decode = (file) => Buffer.from(file.content, "base64").toString("utf8");

// ── Login ──
const setUp = () => { if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) throw new Stop(503, "Login is not set up yet.", { setup: true }); };
const secret = () => randomBytes(32).toString("base64url");
const equal = (a, b) => typeof a === "string" && typeof b === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const back = (why) => go(`/admin/?login=${why}`, [cookie(LOGIN, "", 0, "Lax")]);

function login(request) {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return go("/admin/?login=setup");
  const state = secret(), proof = secret();
  const to = new URL(WEB + "/login/oauth/authorize");
  to.search = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    redirect_uri: origin(request) + "/api/admin/callback",
    state,
    code_challenge: createHash("sha256").update(proof).digest("base64url"),
    code_challenge_method: "S256",
    allow_signup: "false",
  });
  return go(to, [cookie(LOGIN, seal({ use: "login", until: Date.now() + 600e3, state, proof }), 600, "Lax")]);
}

async function callback(request) {
  setUp();
  const asked = new URL(request.url, origin(request)).searchParams;
  const saved = unseal(read(request, LOGIN), "login");
  if (!saved || !equal(saved.state, asked.get("state"))) return back("again");
  let answer;
  try {
    const r = await fetch(WEB + "/login/oauth/access_token", {
      method: "POST",
      headers: { accept: "application/json", "content-type": "application/json" },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code: asked.get("code"), redirect_uri: origin(request) + "/api/admin/callback", code_verifier: saved.proof }),
      signal: AbortSignal.timeout(20000),
    });
    answer = await r.json();
  } catch { return back("again"); }
  if (!answer?.access_token) return back("again");
  const user = await github(answer.access_token, "/user");
  if (user.id !== OWNER) {
    await forget(answer.access_token);
    return back("denied");
  }
  const { installations } = await github(answer.access_token, "/user/installations");
  if (!installations?.length) {
    await forget(answer.access_token);
    return back("install"); // it could read the site, but not change it
  }
  const seconds = Math.min(HOURS * 3600, Number(answer.expires_in) || HOURS * 3600);
  const session = seal({ use: "session", until: Date.now() + seconds * 1000, access: answer.access_token, name: user.name || user.login, login: user.login });
  return go("/admin/", [cookie(SESSION, session, seconds, "Strict"), cookie(LOGIN, "", 0, "Lax")]);
}

// Tell GitHub the access is no longer needed
async function forget(access) {
  try {
    await fetch(`${API}/applications/${env.GITHUB_CLIENT_ID}/token`, {
      method: "DELETE",
      headers: { authorization: `Basic ${Buffer.from(`${env.GITHUB_CLIENT_ID}:${env.GITHUB_CLIENT_SECRET}`).toString("base64")}`, accept: "application/vnd.github+json", "content-type": "application/json", "user-agent": "site-admin" },
      body: JSON.stringify({ access_token: access }),
      signal: AbortSignal.timeout(8000),
    });
  } catch { /* it ends by itself after 8 hours */ }
}
async function logout(request, session) {
  await forget(session.access);
  return json(200, {}, { "set-cookie": cookie(SESSION, "", 0, "Strict") });
}

// ── Reading ──
async function load(request, session) {
  const file = await repo(session, `/contents/${CONTENT}?ref=${encodeURIComponent(BRANCH)}`);
  return json(200, { content: JSON.parse(decode(file)), blob: file.sha, name: session.name, until: session.until, where: WHERE });
}

async function history(request, session) {
  const commits = await repo(session, `/commits?sha=${encodeURIComponent(BRANCH)}&path=${CONTENT}&per_page=40`);
  return json(200, { versions: commits.map((c) => ({ sha: c.sha, at: c.commit.committer.date, text: c.commit.message.slice(0, 4000) })) });
}

async function version(request, session) {
  const sha = new URL(request.url, origin(request)).searchParams.get("sha") || "";
  if (!/^[0-9a-f]{40}$/.test(sha)) throw new Stop(400, "That version does not exist.");
  const file = await repo(session, `/contents/${CONTENT}?ref=${sha}`);
  return json(200, { content: JSON.parse(decode(file)) });
}

// ── Writing ──
// One picture, already made small by the panel. It shows up on the site only once content points to it.
async function pictureIn(request, session) {
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > 1.6e6) throw new Stop(413, "This picture is too large.");
  const webp = bytes.subarray(0, 4).toString("latin1") === "RIFF" && bytes.subarray(8, 12).toString("latin1") === "WEBP";
  const jpg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (!webp && !jpg) throw new Stop(415, "Only pictures can be added.");
  const blob = await repo(session, "/git/blobs", { method: "POST", body: { content: bytes.toString("base64"), encoding: "base64" } });
  return json(200, { sha: blob.sha });
}

async function publish(request, session) {
  const sent = await request.json().catch(() => null);
  if (!sent?.content) throw new Stop(400, "Nothing to publish.");
  const content = clean(sent.content);
  const wrong = check(content).filter((p) => p.stop);
  if (wrong.length) throw new Stop(422, wrong[0].text, { problems: wrong });

  // The site as it is now
  const head = (await repo(session, `/git/ref/heads/${BRANCH}`)).object.sha;
  const commit = await repo(session, `/git/commits/${head}`);
  const tree = await repo(session, `/git/trees/${commit.tree.sha}?recursive=1`);
  const here = new Map(tree.tree.filter((f) => f.type === "blob").map((f) => [f.path, f.sha]));
  if (here.get(CONTENT) !== sent.blob) throw new Stop(409, "The site was changed somewhere else since you opened it.", { changed: true });
  const open = async (path) => {
    if (!here.has(path)) throw new Stop(500, `${path} is missing from the site.`);
    return decode(await repo(session, `/git/blobs/${here.get(path)}`));
  };
  const [old, ...texts] = await Promise.all([CONTENT, ...PAGES].map(open));
  const told = changes(JSON.parse(old), content);
  if (!told.length) throw new Stop(400, "There is nothing new to publish.");

  // New pictures: only where pictures go, and never over one that is there
  const files = [];
  for (const path of paths(content)) {
    if (here.has(path)) continue;
    const sha = sent.files?.[path];
    if (!isPath(path) || !/^[0-9a-f]{40}$/.test(sha || "")) throw new Stop(422, `The picture ${path.split("/").pop()} is missing. Remove it and add it again.`);
    files.push({ path, mode: "100644", type: "blob", sha });
  }
  const saved = new Date().toISOString(), pages = Object.fromEntries(PAGES.map((name, i) => [name, texts[i]]));
  const made = { ...render(content, pages), [CONTENT]: write(content, saved) };
  for (const [path, text] of Object.entries(made)) if (pages[path] !== text) files.push({ path, mode: "100644", type: "blob", content: text });

  const title = told.length === 1 ? told[0].text : `${told.length} changes`;
  const next = await repo(session, "/git/trees", { method: "POST", body: { base_tree: commit.tree.sha, tree: files } });
  const commitNew = await repo(session, "/git/commits", { method: "POST", body: { message: `Admin: ${title}\n\n${told.map((t) => `- ${t.text}`).join("\n")}`, tree: next.sha, parents: [head] } });
  try {
    await repo(session, `/git/refs/heads/${BRANCH}`, { method: "PATCH", body: { sha: commitNew.sha, force: false } });
  } catch (e) {
    if (e.github === 422) throw new Stop(409, "The site was changed somewhere else since you opened it.", { changed: true });
    throw e;
  }
  return json(200, { saved, commit: commitNew.sha, blob: next.tree?.find((f) => f.path === CONTENT)?.sha || null });
}

// ── Every request comes in here ──
const OPEN = { login, callback };
const GET = { load, history, version }, POST = { picture: pictureIn, publish, logout };

export async function handle(request) {
  try {
    const what = new URL(request.url, origin(request)).pathname.split("/").filter(Boolean).pop();
    if (request.method === "GET" && Object.hasOwn(OPEN, what)) return await OPEN[what](request);
    const list = { GET, POST }[request.method];
    if (!list || !Object.hasOwn(list, what)) throw new Stop(404, "Not found.");
    // Only the panel itself may ask, never another website through a logged-in browser
    const from = request.headers.get("sec-fetch-site");
    if (from && from !== "same-origin") throw new Stop(403, "Not from here.");
    if (request.method === "POST" && request.headers.get("origin") !== origin(request)) throw new Stop(403, "Not from here.");
    setUp();
    const session = unseal(read(request, SESSION), "session");
    if (!session) throw new Stop(401, "Log in first.");
    return await list[what](request, session);
  } catch (e) {
    if (e instanceof Stop) return json(e.status, { error: e.message, ...e.more });
    console.error(e);
    return json(500, { error: "Something went wrong on the server. Your changes are safe in this browser." });
  }
}
