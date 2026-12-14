// IndexNow for bananaintelligence.ai: tells Bing (and so ChatGPT search, Copilot, DuckDuckGo) which pages changed.
// Usage:
//   node scripts/indexnow.mjs --dry-run              list every sitemap URL and the request body, send nothing
//   node scripts/indexnow.mjs --all                  submit every sitemap URL (the one-time submit)
//   node scripts/indexnow.mjs --changed BASE HEAD    submit only the sitemap pages whose files changed between two commits
//   add --dry-run to any mode to print instead of send; add --live to read the live sitemap instead of the local file
// The key is public by design: IndexNow checks it against the key file served at the site root.
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const HOST = "bananaintelligence.ai";
export const KEY = "11f611a301914c3286f06579baea72ec";
export const ENDPOINT = "https://api.indexnow.org/indexnow";

export function sitemapUrls(xml) {
  return [...new Set([...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map((m) => m[1].trim()))];
}

// A changed file belongs to the page whose folder it sits in: index.html, index.md and
// anything else beside them. Files at the root other than index.* belong to no page.
export function changedUrls(files, sitemap) {
  const wanted = new Set();
  for (const f of files) {
    const dir = posix.dirname(f);
    const name = posix.basename(f);
    if (dir === "." && !/^index\.(html|md)$/.test(name)) continue;
    wanted.add(`https://${HOST}/${dir === "." ? "" : dir + "/"}`);
  }
  return sitemap.filter((u) => wanted.has(u));
}

export function requestBody(urls) {
  return { host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls };
}

async function main(argv) {
  const dry = argv.includes("--dry-run");
  const live = argv.includes("--live");
  const ci = argv.indexOf("--changed");
  if (ci === -1 && !argv.includes("--all") && !dry) {
    console.error("Usage: indexnow.mjs (--dry-run | --all | --changed BASE HEAD) [--live] [--dry-run]");
    return 2;
  }
  let xml;
  if (live) {
    const r = await fetch(`https://${HOST}/sitemap.xml`);
    if (!r.ok) { console.error(`Error: sitemap fetch ${r.status}`); return 1; }
    xml = await r.text();
  } else {
    xml = readFileSync(join(ROOT, "sitemap.xml"), "utf8");
  }
  const all = sitemapUrls(xml);
  if (!all.length) { console.error("Error: sitemap has no URLs"); return 1; }

  let urls = all;
  if (ci !== -1) {
    const [base, head] = [argv[ci + 1], argv[ci + 2]];
    if (!base || !head) { console.error("Error: --changed needs BASE and HEAD"); return 2; }
    const out = execFileSync("git", ["diff", "--name-only", base, head], { cwd: ROOT, encoding: "utf8" });
    urls = changedUrls(out.split("\n").filter(Boolean), all);
    if (!urls.length) { console.log("No sitemap pages changed. Nothing to submit."); return 0; }
  }

  if (!existsSync(join(ROOT, `${KEY}.txt`)) || readFileSync(join(ROOT, `${KEY}.txt`), "utf8").trim() !== KEY) {
    console.error("Error: key file missing or wrong"); return 1;
  }
  console.log(`IndexNow URLs to send: ${urls.length}`);
  for (const u of urls) console.log(u);
  const body = requestBody(urls);
  if (dry) { console.log("JSON body:\n" + JSON.stringify(body)); return 0; }
  const r = await fetch(ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify(body) });
  console.log(`IndexNow ${r.status}`);
  return r.status === 200 || r.status === 202 ? 0 : 1;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  process.exitCode = await main(process.argv.slice(2));
}
