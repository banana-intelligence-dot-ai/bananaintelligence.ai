// IndexNow checks. Run: node --test "tests/*.test.mjs"
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { sitemapUrls, changedUrls, requestBody, KEY, HOST } from "../scripts/indexnow.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const sitemap = sitemapUrls(readFileSync(join(ROOT, "sitemap.xml"), "utf8"));

test("the key file is at the root and its body is the key", () => {
  assert.equal(readFileSync(join(ROOT, `${KEY}.txt`), "utf8").trim(), KEY);
});

test("the sitemap lists the 12 pages", () => {
  assert.equal(sitemap.length, 12);
  assert.ok(sitemap.every((u) => u.startsWith(`https://${HOST}/`)));
});

test("a deploy submits only the pages whose files changed", () => {
  assert.deepEqual(changedUrls(["how-we-build/index.html"], sitemap), [`https://${HOST}/how-we-build/`]);
  assert.deepEqual(changedUrls(["index.html"], sitemap), [`https://${HOST}/`]);
  assert.deepEqual(changedUrls(["index.md", "how-we-build/index.md"], sitemap).sort(), [`https://${HOST}/`, `https://${HOST}/how-we-build/`].sort());
});

test("files that belong to no page submit nothing", () => {
  assert.deepEqual(changedUrls(["CLAUDE.md", "tests/x.mjs", "daystart/privacy/index.html", "og.png", "vercel.json"], sitemap), []);
});

test("the request body names the key file", () => {
  const b = requestBody(["https://bananaintelligence.ai/"]);
  assert.equal(b.keyLocation, `https://${HOST}/${KEY}.txt`);
  assert.equal(b.host, HOST);
});

test("--dry-run lists all 12 URLs", () => {
  const out = execFileSync("node", [join(ROOT, "scripts/indexnow.mjs"), "--dry-run"], { encoding: "utf8" });
  assert.match(out, /IndexNow URLs to send: 12/);
});

test("--changed reads a real git diff and sends only that page", () => {
  const dir = mkdtempSync(join(tmpdir(), "indexnow-"));
  mkdirSync(join(dir, "scripts"));
  cpSync(join(ROOT, "scripts/indexnow.mjs"), join(dir, "scripts/indexnow.mjs"));
  cpSync(join(ROOT, "sitemap.xml"), join(dir, "sitemap.xml"));
  cpSync(join(ROOT, `${KEY}.txt`), join(dir, `${KEY}.txt`));
  const git = (...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", ...a], { cwd: dir });
  git("init", "-q");
  mkdirSync(join(dir, "how-we-build"));
  writeFileSync(join(dir, "how-we-build/index.html"), "a");
  git("add", "."); git("commit", "-qm", "one");
  writeFileSync(join(dir, "how-we-build/index.html"), "b");
  writeFileSync(join(dir, "notes.txt"), "x");
  git("add", "."); git("commit", "-qm", "two");
  const out = execFileSync("node", [join(dir, "scripts/indexnow.mjs"), "--changed", "HEAD~1", "HEAD", "--dry-run"], { cwd: dir, encoding: "utf8" });
  assert.match(out, /URLs to send: 1\n/);
  assert.match(out, /how-we-build\/\n/);
});

test("the workflow only runs on a successful Production deploy and pins its action", () => {
  const y = readFileSync(join(ROOT, ".github/workflows/indexnow.yml"), "utf8");
  assert.match(y, /deployment\.environment == 'Production'/);
  assert.match(y, /deployment_status\.state == 'success'/);
  assert.match(y, /actions\/checkout@[0-9a-f]{40}/);
});
