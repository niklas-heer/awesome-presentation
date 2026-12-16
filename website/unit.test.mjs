import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import worker from "./worker.mjs";
const at = (path) => fileURLToPath(new URL(path, import.meta.url));

test("only fixed, empty, same-origin POSTs reach the private counters", async () => {
  const origin = "https://talks.nheer.io";
  const calls = [];
  const limits = [];
  const env = {
    COUNTERS: { record: async (action) => calls.push(action) > 0 },
    EVENT_LIMIT: { limit: async ({ key }) => ({ success: limits.push(key) > 0 }) },
  };
  const send = async (action, headers = {}, options = {}) =>
    (
      await worker.fetch(
        new Request((options.origin ?? origin) + "/_events/" + action, {
          method: "POST",
          headers: { Origin: origin, "Sec-Fetch-Site": "same-origin", "X-Site-Event": "1", ...headers },
          ...options,
        }),
        env,
      )
    ).status;
  for (const headers of [
    { DNT: "1" },
    { "Sec-GPC": "1" },
    { Origin: "https://example.org" },
    { "Sec-Fetch-Site": "same-site" },
    { "User-Agent": "HeadlessChrome" },
    { "User-Agent": "Googlebot/2.1" },
    { "X-Site-Event": "0" },
  ])
    assert.equal(await send("view", headers), 204);
  assert.equal(await send("open", {}, { body: "private text" }), 204);
  assert.equal(await send("view", {}, { origin: "https://talks.example.workers.dev" }), 204);
  assert.equal(await send("view?task=test"), 404);
  for (const action of ["other", "edit/1", "", "constructor"]) assert.equal(await send(action), 404);
  assert.equal(await send("view", {}, { method: "GET" }), 405);
  assert.deepEqual([calls, limits], [[], []]);
  const actions = ["view", "open", "slide", "session", "fullscreen", "source", "github"];
  for (const action of actions) assert.equal(await send(action), 204);
  assert.deepEqual([calls, limits], [actions, actions]);
  env.EVENT_LIMIT.limit = async () => ({ success: false });
  assert.equal(await send("view"), 204);
  assert.deepEqual(calls, actions);
  env.EVENT_LIMIT.limit = async () => {
    throw Error("unavailable");
  };
  assert.equal(await send("view"), 503);
});

test("the production configuration needs a Worker name and keeps it out of Git", () => {
  const file = at(".wrangler/production.json");
  const kept = existsSync(file) ? readFileSync(file) : null;
  const configure = (name) => spawnSync(process.execPath, [at("config.mjs")], { env: { ...process.env, COUNTER_SERVICE: name } }).status;
  try {
    assert.notEqual(configure(""), 0);
    assert.notEqual(configure("https://example.org"), 0);
    assert.equal(configure("example-counters"), 0);
    const config = JSON.parse(readFileSync(file, "utf8"));
    assert.deepEqual(config.services, [{ binding: "COUNTERS", service: "example-counters", entrypoint: "TalksMetrics" }]);
    assert.equal(config.name, "talks");
    assert.equal(config.main, "../worker.mjs");
    assert.equal(config.assets.directory, "../dist");
    assert.deepEqual(config.ratelimits, [{ name: "EVENT_LIMIT", namespace_id: "16122113", simple: { limit: 120, period: 60 } }]);
    assert.deepEqual([config.workers_dev, config.preview_urls], [false, false]);
    assert.deepEqual(config.routes, [{ pattern: "talks.nheer.io/*", zone_name: "nheer.io" }]);
    assert.equal(spawnSync("git", ["check-ignore", "-q", file], { cwd: at("..") }).status, 0);
  } finally {
    if (kept) writeFileSync(file, kept, { mode: 0o600 });
    else rmSync(file, { force: true });
  }
});

test("all four decks retain their own paths, titles and Reveal coordinates", () => {
  const home = readFileSync(at("dist/index.html"), "utf8");
  const rules = readFileSync(at("dist/_redirects"), "utf8").trim().split("\n");
  assert.equal(rules[0], "/ /index.html 200");
  const decks = [...home.matchAll(/<section class="deck" id="(\w+)" [^>]+data-path="([^"]+)">([\s\S]*?)<\/section>/g)];
  const counts = { git: 42, cpp: 18, linux: 27, transactions: 30 };
  assert.deepEqual(decks.map(d => d[1]), Object.keys(counts));
  for (const [, id, url, pages] of decks) {
    const coords = [...pages.matchAll(/data-coord="(\d+\/\d+)"/g)].map(m => m[1]);
    assert.equal(coords.length, counts[id]);
    assert.equal(new Set(coords).size, counts[id]);
    assert.equal(coords[0], "0/0");
    assert.ok(rules.includes(url.slice(0, -5) + " " + url + " 200"));
    const html = readFileSync(at("dist" + url), "utf8");
    assert.ok(html.includes('data-start="' + id + '"'));
    assert.ok(html.includes('href="https://talks.nheer.io' + url + '"'));
  }
  assert.ok(home.includes("tBruch&amp; operator"));
  assert.ok(home.includes("https://github.com/niklas-heer/dvocc16"));
  assert.ok(home.includes("https://github.com/niklas-heer/dvoc17"));
  assert.ok(home.includes("https://creativecommons.org/licenses/by-sa/4.0/"));
});

test("assets stay local and legacy links still serve the original files", () => {
  const home = readFileSync(at("dist/index.html"), "utf8");
  for (const [, url] of home.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (url.startsWith("/")) assert.ok(existsSync(at("dist" + url)), url);
  }
  assert.doesNotMatch(home, /src="(?!\/(?!\/))|<script(?![^>]* src=)|contenteditable|style="/);
  for (const file of ["assets/img/linux.png", "talks/img/2016_03_03-git/git1.jpg", "talks/js/reveal.js", "vendor/material.min.css"]) {
    assert.deepEqual(readFileSync(at("dist/" + file)), readFileSync(at("../public/" + file)));
  }
});
