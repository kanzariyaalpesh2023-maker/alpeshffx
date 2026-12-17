/*
  Do the pages still say what content.json says? Run before publishing by hand:
    node tools/check.mjs          says what differs
    node tools/check.mjs --write  writes content.json into the pages again
*/
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CONTENT, DATA, PAGES, check, clean, paths, render, write } from "../admin/site.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = (f) => readFileSync(root + f, "utf8");
const raw = JSON.parse(read(CONTENT)), content = clean(raw), wrong = [];

for (const p of check(content)) console.log(`${p.stop ? "✗" : "!"} ${p.text}`), p.stop && wrong.push(p.text);
for (const p of paths(content)) if (!existsSync(root + p)) wrong.push(`missing picture: ${p}`);
if (write(raw, raw.saved) !== read(CONTENT)) wrong.push(`${CONTENT} is not in its usual form`);

const made = render(content, Object.fromEntries(PAGES.map((f) => [f, read(f)])));
for (const f of [...PAGES, DATA]) {
  if (made[f] === read(f)) continue;
  if (process.argv.includes("--write")) writeFileSync(root + f, made[f]), console.log(`written: ${f}`);
  else wrong.push(`${f} differs from ${CONTENT}`);
}
if (wrong.length) { console.log(wrong.map((w) => `✗ ${w}`).join("\n")); process.exit(1); }
console.log("✓ The pages and content.json match");
