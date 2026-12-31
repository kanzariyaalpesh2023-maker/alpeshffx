/*
  The whole site with its admin panel on this computer, to try things out:
    node tools/local.mjs [port]      then open http://localhost:4330/admin

  It works on a copy in a temporary folder, with a pretend GitHub and a pretend Vercel.
  Nothing done here can reach the real site, and stopping it throws the copy away.
*/
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.argv[2]) || 4330, here = `http://localhost:${port}`;
const DEPLOY = 4000; // how long the pretend Vercel takes, in ms

// ── The copy ──
const copy = mkdtempSync(join(tmpdir(), "site-admin-"));
cpSync(source, copy, { recursive: true, filter: (f) => !/\/(\.git|tools)$/.test(f) });
const git = (args, { input, env } = {}) => execFileSync("git", ["-C", copy, "-c", "user.name=Practice", "-c", "user.email=practice@localhost", ...args], { input, env: { ...process.env, ...env }, maxBuffer: 5e8, stdio: ["pipe", "pipe", "pipe"] });
const say = (...args) => git(...args).toString().trim();
git(["init", "-q", "-b", "main"]);
git(["add", "-A"]);
git(["commit", "-qm", "The site as it is now"]);
for (const end of ["SIGINT", "SIGTERM"]) process.on(end, () => { rmSync(copy, { recursive: true, force: true }); process.exit(); });

// ── The pretend GitHub: only what api/_admin/handle.mjs asks for ──
const pretend = { user: 342816182, pause: 0, away: 0 }; // changed by tests through /_github/_set
const R = "/repos/kanzariyaalpesh2023-maker/alpeshffx";
const entry = (line) => { const [, mode, type, sha, path] = /^(\S+) (\S+) (\S+)\s+(.*)$/.exec(line); return { path, mode, type, sha }; };
function gitHub(method, url, headers, body) {
  const path = url.pathname.slice("/_github".length), ask = url.searchParams;
  const ok = (data, status = 200) => [status, data];
  if (path === "/_set") return Object.assign(pretend, Object.fromEntries([...ask].map(([k, v]) => [k, Number(v)]))), ok(pretend);
  if (path === "/login/oauth/authorize") return [302, null, { location: `${ask.get("redirect_uri")}?code=practice&state=${ask.get("state")}` }];
  if (path === "/login/oauth/access_token") return ok(JSON.parse(body).code === "practice" ? { access_token: "practice", expires_in: 28800 } : { error: "bad_verification_code" });
  if (path.startsWith("/applications/")) return ok(null, 204);
  if (headers.authorization !== "Bearer practice") return ok({ message: "Bad credentials" }, 401);
  if (path === "/user") return ok({ id: pretend.user, login: "practice", name: "Alpesh Kanzariya" });
  if (path === "/user/installations") return ok({ installations: pretend.away ? [] : [{ id: 1 }] });
  if (method !== "GET" && pretend.pause > 0) { pretend.pause--; return [403, { message: "secondary rate limit" }, { "retry-after": "2" }]; }
  if (method !== "GET" && pretend.away > 0) { pretend.away--; return ok({ message: "Resource not accessible by integration" }, 403); }
  const is = (re) => re.exec(path.startsWith(R) ? path.slice(R.length) : "");
  const data = body?.length ? JSON.parse(body) : null;
  let m;
  try {
    if ((m = is(/^\/git\/ref\/heads\/(.+)$/))) return ok({ object: { sha: say(["rev-parse", `refs/heads/${m[1]}`]) } });
    if ((m = is(/^\/git\/commits\/(\w+)$/))) return ok({ sha: m[1], tree: { sha: say(["rev-parse", `${m[1]}^{tree}`]) } });
    if ((m = is(/^\/git\/trees\/(\w+)$/))) return ok({ sha: m[1], tree: say(["ls-tree", "-r", m[1]]).split("\n").map(entry) });
    if ((m = is(/^\/git\/blobs\/(\w+)$/))) return ok({ content: git(["cat-file", "blob", m[1]]).toString("base64"), encoding: "base64" });
    if ((m = is(/^\/contents\/(.+)$/))) {
      const at = `${ask.get("ref") || "main"}:${m[1]}`;
      return ok({ sha: say(["rev-parse", "--verify", at]), content: git(["show", at]).toString("base64"), encoding: "base64" });
    }
    if (is(/^\/commits$/)) {
      const log = say(["log", "--format=%H%x00%cI%x00%B%x01", ask.get("sha"), "--", ask.get("path")]);
      return ok(log.split("\x01").map((x) => x.trim()).filter(Boolean).map((x) => { const [sha, date, message] = x.split("\x00"); return { sha, commit: { message, committer: { date } } }; }));
    }
    if (method === "POST" && is(/^\/git\/blobs$/)) return ok({ sha: say(["hash-object", "-w", "--stdin"], { input: Buffer.from(data.content, data.encoding) }) }, 201);
    if (method === "POST" && is(/^\/git\/trees$/)) {
      const env = { GIT_INDEX_FILE: join(copy, ".git", `index-${Date.now()}`) };
      git(["read-tree", data.base_tree], { env });
      for (const f of data.tree) {
        const sha = f.sha || say(["hash-object", "-w", "--stdin"], { input: f.content });
        git(["cat-file", "-e", sha]);
        git(["update-index", "--add", "--cacheinfo", `${f.mode},${sha},${f.path}`], { env });
      }
      const sha = say(["write-tree"], { env });
      rmSync(env.GIT_INDEX_FILE, { force: true });
      return ok({ sha, tree: say(["ls-tree", sha]).split("\n").map(entry) }, 201);
    }
    if (method === "POST" && is(/^\/git\/commits$/)) return ok({ sha: say(["commit-tree", data.tree, "-p", data.parents[0], "-F", "-"], { input: data.message }) }, 201);
    if (method === "PATCH" && (m = is(/^\/git\/refs\/heads\/(.+)$/))) {
      const old = say(["rev-parse", `refs/heads/${m[1]}`]);
      git(["merge-base", "--is-ancestor", old, data.sha]); // fails when it would lose a commit
      git(["update-ref", `refs/heads/${m[1]}`, data.sha, old]);
      setTimeout(() => { git(["reset", "-q", "--hard", "main"]); console.log(`Live on the copy: ${say(["log", "-1", "--format=%s"])}`); }, DEPLOY); // the pretend Vercel
      return ok({ object: { sha: data.sha } });
    }
  } catch (e) { return ok({ message: String(e.stderr || e) }, 422); }
  return ok({ message: "Not Found" }, 404);
}

// ── The server, answering like Vercel does ──
Object.assign(process.env, { ADMIN_LOCAL: "1", GITHUB_WEB: `${here}/_github`, GITHUB_API: `${here}/_github`, GITHUB_CLIENT_ID: "practice", GITHUB_CLIENT_SECRET: process.env.PRACTICE_SECRET ?? createHash("sha256").update(copy).digest("hex") });
const { handle } = await import("../api/_admin/handle.mjs");
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".ico": "image/x-icon", ".woff2": "font/woff2", ".svg": "image/svg+xml" };
const extra = (path) => Object.fromEntries((JSON.parse(readFileSync(source + "vercel.json", "utf8")).headers || []).filter((h) => new RegExp(`^${h.source}$`).test(path)).flatMap((h) => h.headers.map((x) => [x.key, x.value])));

createServer(async (req, res) => {
  const url = new URL(req.url, here), parts = [];
  for await (const c of req) parts.push(c);
  const body = Buffer.concat(parts);
  try {
    if (url.pathname.startsWith("/_github/")) {
      const [status, data, headers = {}] = gitHub(req.method, url, req.headers, body);
      return res.writeHead(status, { "content-type": "application/json", ...headers }).end(data ? JSON.stringify(data) : "");
    }
    if (url.pathname.startsWith("/api/admin/")) {
      const r = await handle(new Request(here + req.url, { method: req.method, headers: req.headers, body: req.method === "GET" ? undefined : body }));
      const headers = Object.fromEntries(r.headers);
      // Safari takes no secure cookies from localhost; the real site is https, so there they stay
      const safari = /AppleWebKit(?!.*Chrom)/.test(req.headers["user-agent"] || "");
      if (r.headers.getSetCookie().length) headers["set-cookie"] = r.headers.getSetCookie().map((c) => (safari ? c.replace("; Secure", "") : c));
      return res.writeHead(r.status, headers).end(Buffer.from(await r.arrayBuffer()));
    }
    // The panel's own files come straight from the source, so changes to them show at once
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    let file = join(/^\/admin(\/|$)/.test(path) ? source : copy, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
    if (!existsSync(file) && existsSync(`${file}.html`)) file += ".html"; // as Vercel's cleanUrls does
    if (/\/(\.git|tools|api)(\/|$)/.test(path) || !existsSync(file)) return res.writeHead(404, { "content-type": "text/plain" }).end("Not found");
    const data = readFileSync(file), etag = `"${createHash("md5").update(data).digest("hex")}"`;
    const headers = { "cache-control": "public, max-age=0, must-revalidate", etag, ...extra(url.pathname) };
    if (req.headers["if-none-match"] === etag) return res.writeHead(304, headers).end();
    res.writeHead(200, { ...headers, "content-type": TYPES[extname(file)] || "application/octet-stream", "content-length": data.length }).end(data);
  } catch (e) { console.error(e); res.writeHead(500).end("Error"); }
}).listen(port, "127.0.0.1", () => console.log(`Practice copy: ${here}/admin\n(files in ${copy})`));
