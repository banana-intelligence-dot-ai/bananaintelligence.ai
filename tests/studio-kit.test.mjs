// Studio kit checks. Run: node --test "tests/*.test.mjs"
// The site has no build step, so "the built site" is the repo root, served the way Vercel serves it
// (a folder answers with its index.html, dot folders such as .well-known are served).
// Set STUDIO_KIT_LIVE=1 to also fetch every external footer link and require 200 (needs open network).
import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync, readdirSync } from "node:fs";
import { dirname, join, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const ADDRESS = "131 Continental Dr, Suite 305, Newark, DE 19713, US";
const FAMILY = {
  DayStart: "https://daystartai.app",
  "My Happenings": "https://myhappenings.com",
  "Artifact News": "https://artifactnews.ai",
  "Spooky Particles": "https://spookyparticles.com",
  Louie: "https://louietheemail.com",
  "Plain Ballot": "https://plainballot.com",
};
const TYPES = { ".html": "text/html", ".txt": "text/plain", ".md": "text/markdown" };

// Every page of the studio's own site (daystart/ is DayStart's and is left alone).
function pages(dir = "", out = []) {
  for (const f of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = join(dir, f.name);
    if (["daystart", "docs", ".git", "node_modules", "tests", "tools", "media", "data"].includes(rel)) continue;
    if (f.isDirectory()) pages(rel, out);
    else if (f.name === "index.html") out.push("/" + dir + (dir ? "/" : ""));
  }
  return out;
}
const PAGES = pages();

let server, base;
test.before(async () => {
  server = createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    let file = join(ROOT, p);
    if (!file.startsWith(ROOT) || !existsSync(file)) { res.writeHead(404).end("not found"); return; }
    if (statSync(file).isDirectory()) { file = join(file, "index.html"); if (!existsSync(file)) { res.writeHead(404).end(); return; } }
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream" }).end(readFileSync(file));
  });
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const get = async path => { const r = await fetch(base + path); return { status: r.status, text: await r.text() }; };
const footerOf = html => (html.match(/<footer[\s\S]*?<\/footer>/) ?? [""])[0];
const linksOf = footer => [...footer.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(m => m[1].replace(/&amp;/g, "&"));
const textOf = footer => footer.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

test("the site has pages to check", () => assert.ok(PAGES.length >= 12, PAGES.join(" ")));

for (const page of PAGES) {
  test(`footer on ${page}`, async () => {
    const { status, text } = await get(page);
    assert.equal(status, 200);
    const footer = footerOf(text);
    assert.ok(footer, "page has a footer");
    const links = linksOf(footer);
    const body = textOf(footer);

    // the family, by name, one link each, each tagged ?ct=studio
    for (const [name, url] of Object.entries(FAMILY)) {
      const hits = links.filter(l => l === `${url}/?ct=studio` || l === `${url}?ct=studio`);
      assert.equal(hits.length, 1, `${name}: exactly one ${url}?ct=studio link`);
      assert.ok(body.includes(name), `${name} is named in the footer`);
    }

    // legal line and the one public postal address
    assert.ok(body.includes("© 2026 Banana Intelligence, LLC"), "legal line");
    assert.ok(body.includes(ADDRESS), "postal address");
    assert.ok(!/SF East Bay/.test(body), "no other address");
    assert.ok(links.includes("mailto:support@bananaintelligence.ai"), "support contact");
    assert.ok(!/@bananaintelligence\.ai/.test(links.filter(l => l.startsWith("mailto:") && l !== "mailto:support@bananaintelligence.ai").join()), "no new mailbox");
    assert.ok(!/[–—]/.test(body), "no em or en dashes in the footer");

    // links to studio pages: Security must be there, and every internal link must answer 200
    assert.ok(links.includes("/.well-known/security.txt"), "Security link");
    assert.ok(links.includes("/releases/"), "Changelog link");
    for (const l of links.filter(l => l.startsWith("/"))) {
      const r = await get(l);
      assert.equal(r.status, 200, `footer link ${l} answers 200`);
    }
    // external links must be https
    for (const l of links.filter(l => /^https?:/.test(l))) assert.ok(l.startsWith("https://"), l);
  });
}

test("footer links answer 200 on the live web (STUDIO_KIT_LIVE=1)", { skip: !process.env.STUDIO_KIT_LIVE }, async () => {
  const links = new Set(linksOf(footerOf(readFileSync(join(ROOT, "index.html"), "utf8"))).filter(l => l.startsWith("https://")));
  for (const l of links) {
    const r = await fetch(l, { redirect: "follow" });
    assert.equal(r.status, 200, `${l} answers 200`);
  }
});

test("security.txt (RFC 9116) answers 200, names a contact, and has not expired", async () => {
  const { status, text } = await get("/.well-known/security.txt");
  assert.equal(status, 200, "/.well-known/security.txt answers 200");
  const field = k => [...text.matchAll(new RegExp(`^${k}:[ \\t]*(.+)$`, "gmi"))].map(m => m[1].trim());
  assert.deepEqual(field("Contact"), ["mailto:support@bananaintelligence.ai"]);
  assert.deepEqual(field("Preferred-Languages"), ["en"]);
  assert.deepEqual(field("Canonical"), ["https://bananaintelligence.ai/.well-known/security.txt"]);
  const [exp] = field("Expires");
  assert.match(exp, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/, "Expires is ISO 8601");
  assert.ok(new Date(exp) > new Date(), `Expires ${exp} is in the future`);
  const policy = field("Policy");
  if (policy.length) {
    const path = new URL(policy[0]).pathname;
    assert.equal((await get(path)).status, 200, "Policy page exists");
  } else {
    assert.equal((await get("/security")).status === 200 && (await get("/security/")).status === 200, false, "a /security page exists, so Policy should link it");
  }
});

test("home page JSON-LD parses and describes the company", async () => {
  const { text } = await get("/");
  const blocks = [...text.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m => JSON.parse(m[1]));
  const orgs = blocks.filter(b => b["@type"] === "Organization");
  assert.equal(orgs.length, 1, "exactly one Organization");
  const o = orgs[0];
  assert.equal(o["@context"], "https://schema.org");
  assert.equal(o.name, "Banana Intelligence, LLC");
  assert.equal(o.url, "https://bananaintelligence.ai");
  assert.ok(existsSync(join(ROOT, new URL(o.logo).pathname)), "logo file exists in the repo");
  assert.deepEqual(o.address, {
    "@type": "PostalAddress",
    streetAddress: "131 Continental Dr, Suite 305",
    addressLocality: "Newark",
    addressRegion: "DE",
    postalCode: "19713",
    addressCountry: "US",
  });
  assert.equal(o.email, "support@bananaintelligence.ai");
  const known = ["https://github.com/banana-intelligence-dot-ai", "https://x.com/n8peace"];
  for (const s of o.sameAs) assert.ok(known.includes(s), `sameAs ${s} is already linked in the repo`);
  const brands = (o.brand ?? []).map(b => [b.name, b.url]);
  assert.deepEqual(brands, Object.entries(FAMILY).map(([n, u]) => [n, u + "/"]));
  for (const b of o.brand) assert.equal(b["@type"], "Brand");
});
