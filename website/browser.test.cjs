const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium, webkit } = require("playwright");

const production = "https://talks.nheer.io";
const live = process.argv.includes("--live");
const origin = live ? (process.env.TALKS_ORIGIN || production) : production;
const policy = fs.readFileSync(path.join(__dirname, "public/_headers"), "utf8")
  .match(/Content-Security-Policy: (.*)/)[1];
const errors = [];
const decks = [
  ["git", "2016_03_03-git", 42, "2/1", 4],
  ["cpp", "2016_04_28-overload_operators", 18, "1/1", 3],
  ["linux", "2016_06_23-linux_server", 27, "2/1", 4],
  ["transactions", "2016_08_09-dev_night-transactions", 30, "1/1", 3],
];

async function open(browser, options = {}, privacy = "") {
  const page = await browser.newPage({ reducedMotion: "reduce", ...options });
  page.setDefaultTimeout(7500);
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (!r.ok()) errors.push([r.status(), r.url()]); });
  await page.route("**/*", route => {
    const { origin: host, pathname } = new URL(route.request().url());
    if (host !== origin || pathname.startsWith("/_events/")) {
      errors.push(pathname);
      return route.abort();
    }
    if (live) return route.continue();
    let file = pathname === "/" ? "/index.html" : pathname;
    if (file.startsWith("/talks/") && !path.extname(file)) file += ".html";
    return route.fulfill({
      path: path.join(__dirname, "dist", file), headers: { "content-security-policy": policy },
    });
  });
  await page.addInitScript(mode => {
    Object.defineProperty(navigator, "clipboard", {value: {writeText: async t => { window.copied = t; }}});
    if (!mode) return;
    Object.defineProperties(navigator, {
      webdriver: {value: mode === "auto"},
      doNotTrack: {value: mode === "dnt" ? "1" : null},
      globalPrivacyControl: {value: mode === "gpc"},
    });
    window.events = [];
    window.fetch = (url, opts) => { window.events.push([url, opts]); return Promise.reject(Error("Offline")); };
    document.addEventListener("click", e => { if (e.target.closest("a[data-event]")) e.preventDefault(); });
  }, privacy);
  return page;
}
async function go(page, url) {
  await page.goto("about:blank");
  const res = await page.goto(origin + url);
  assert.equal(res.status(), 200);
  assert.equal(res.headers()["content-security-policy"], policy);
  assert.equal(page.url(), origin + url);
  if (live) {
    assert.equal(res.headers()["referrer-policy"], "no-referrer");
    assert.equal(res.headers()["set-cookie"], undefined);
  }
  await page.waitForSelector(".enhanced");
  await page.evaluate(() => document.fonts.ready);
}
async function axe(page) {
  await page.evaluate(fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8"));
  assert.deepEqual(await page.evaluate(async () =>
    (await window.axe.run()).violations.map(v => [v.id, v.nodes[0].target])), []);
}
async function test(browser) {
  const page = await open(browser);
  await go(page, "/#demo");
  await axe(page);
  assert.equal(await page.locator('.page:visible h2').textContent(), "Einführung in Git");
  assert.ok(await page.locator('a[href="https://nheer.io/?v=1"]').isVisible());
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.textContent("#position"), "02 / 42");
  await page.click("#copy");
  assert.equal(await page.evaluate(() => window.copied), origin + "/#git/2");
  await page.keyboard.press("End");
  assert.ok(await page.isDisabled("#next"));
  await page.keyboard.press("Home");
  await page.click("#expand");
  await page.waitForSelector("#player.expanded");
  await page.click("#expand");
  await page.waitForSelector("#player:not(.expanded)");
  for (const [id, file, size, coord, number] of decks) {
    await page.click(`[data-id=${id}]`);
    assert.equal(await page.locator("#" + id + " .page").count(), size);
    for (const suffix of [".html", ""]) {
      const url = "/talks/" + file + suffix;
      await go(page, url + "#/" + coord);
      assert.equal(await page.locator(".deck:visible").getAttribute("id"), id);
      assert.equal(await page.textContent("#position"), "0" + number + " / " + size);
      await page.click("#next");
      assert.ok(page.url().startsWith(origin + url + "#/"));
      await page.reload();
      assert.equal(await page.textContent("#position"), "0" + (number + 1) + " / " + size);
    }
  }
  for (const id of ["dvocc16", "dvoc17"]) {
    await go(page, "/#" + id);
    assert.ok(await page.locator("#" + id + " a").first().isVisible());
    assert.equal(await page.getAttribute("#source", "href"), "https://github.com/niklas-heer/" + id);
    await axe(page);
  }
  await go(page, "/#cpp/5");
  assert.match(await page.textContent(".page:visible"), /class tBruch/);
  await page.locator("#seek").focus();
  await page.keyboard.press("ArrowLeft");
  assert.equal(await page.textContent("#position"), "04 / 18");
  for (const width of [320, 360, 390, 430, 640, 768, 990, 1024, 1440, 1920]) {
    await page.setViewportSize({width, height: 900});
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  if (live) assert.equal((await page.request.get(origin + "/missing-page/")).status(), 404);
  await page.close();

  const phone = await open(browser, {isMobile:true, hasTouch:true, viewport:{width:390,height:844}});
  await go(phone, "/#demo");
  await phone.tap('[data-id="linux"]');
  await phone.tap("#next");
  assert.equal(await phone.textContent("#position"), "02 / 27");
  await phone.tap('[data-id="dvoc17"]');
  assert.ok(await phone.locator('#dvoc17').isVisible());
  await phone.tap('[data-id="git"]');
  await phone.tap('#expand');
  await phone.waitForSelector("#player.expanded");
  await phone.tap('#expand');
  await phone.waitForSelector("#player:not(.expanded)");
  await axe(phone);
  await phone.close();
}
async function privacy(browser) {
  for (const mode of ["normal", "auto", "dnt", "gpc"]) {
    const page = await open(browser, {}, mode);
    await go(page, "/#demo");
    await page.click('[data-id="cpp"]');
    await page.click("#next");
    await page.click("#prev");
    await page.click("#expand");
    await page.waitForSelector("#player.expanded");
    await page.click("#expand");
    await page.waitForSelector("#player:not(.expanded)");
    await page.click('[data-id="dvoc17"]');
    await page.click("#source");
    await page.click('header a[data-event="github"]');
    const actions = mode === "normal" ? ["view", "open", "slide", "fullscreen", "session", "source", "github"] : [];
    assert.deepEqual(await page.evaluate(() => window.events), actions.map(action => ["/_events/" + action, {
      method: "POST", headers: { "X-Site-Event": "1" }, keepalive: true,
      credentials: "omit", referrerPolicy: "no-referrer", redirect: "error",
    }]));
    await page.close();
  }
}
(async () => {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      await test(browser);
      if (!live && engine === chromium) await privacy(browser);
      assert.deepEqual(errors, []);
      console.log(engine.name(), live ? "live" : "local", "passed");
    } finally { await browser.close(); }
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
