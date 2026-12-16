import { cpSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename } from "node:path";
import { fileURLToPath } from "node:url";

const here = path => fileURLToPath(new URL(path, import.meta.url));
const read = path => readFileSync(here(path), "utf8");
const out = here("dist");
const git = "https://github.com/niklas-heer/";
const decks = [
  ["git", "2016_03_03-git", "03 Mar 2016", "Introduction to Git", 42, "Einführung in Git", "Linux statt Windows"],
  ["cpp", "2016_04_28-overload_operators", "28 Apr 2016", "C++ operators", 18, "Operatoren überladen", "C++"],
  ["linux", "2016_06_23-linux_server", "23 Jun 2016", "Linux servers", 27, "Linux Server", "GNU / Linux"],
  ["transactions", "2016_08_09-dev_night-transactions", "09 Aug 2016", "Transaction patterns", 30, "Transaction Patterns", "/dev/night"],
];
const sessions = [
  ["dvocc16", "2016", "DevOps Camp Compact", "Caddy and HTTPS",
    "The 2016 session paired a small web server with Let’s Encrypt. Look at the old Caddyfile to see how a single site served Markdown, compressed responses and rendered a template.",
    "The notes cover QUIC, editor support and running Caddy under systemd."],
  ["dvoc17", "2017", "DevOps Camp", "Caddy in Docker",
    "The follow-up moved the server into a container. The session log separates three things that need to survive a restart: certificates, the site files and the Caddyfile.",
    "The notes also show how we built a separate image for the Git plugin."],
];
const alt = {
  "git1.jpg": "Git illustration 1", "git2.jpg": "Git illustration 2",
  "git_log_1.png": "Git log with commit hashes and authors", "git_log_2.png": "Another view of the Git log",
  "local-remote.png": "Git transfers from the working directory to staging, local and remote repositories",
  "gitkraken.png": "GitKraken commit graph", "fire.png": "In case of fire: commit, push, leave the building",
  "all_the.jpg": "Closing illustration about operator overloading",
  "fourfreedoms.png": "The four freedoms of free software", "linus.png": "Linus Torvalds",
  "Linux_Kernel_Struktur.svg.png": "Linux kernel structure", "richard-stallman.png": "Richard Stallman",
  "debian.jpg": "Debian", "1024px-Red_Hat_logo.svg.png": "Red Hat", "LPIC-1.png": "LPIC-1 certification",
  "stallman.jpg": "Richard Stallman", "Docker-linux-interfaces.svg.png": "Docker interfaces to the Linux kernel",
  "Hypervisors_new_V2.jpg": "Virtual machines running on a hypervisor", "dev_night-logo.png": "/dev/night",
  "bsp1.jpg": "Transaction example 1", "bsp2.jpg": "Transaction example 2", "bsp3.jpg": "Transaction example 3",
  "map.jpg": "Map of transaction patterns", "ACID.jpg": "Atomicity, consistency, isolation and durability",
  "MySQL.png": "MySQL", "comp.jpg": "Composite transaction diagram",
  "2phase-1.jpg": "Two-phase commit, first step", "2phase-2.jpg": "Two-phase commit, second step",
  "happy-dance.gif": "Celebratory dance",
};
const escape = s => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

// Keep the slide content and credits. The archived Reveal runtime, editing
// attributes, animated fragments and externally hosted images stay out of the player.
function body(html) {
  return html.trim()
    .replace(/<pre[^>]*>\s*<code[^>]*>([\s\S]*?)<\/code>\s*<\/pre>/gi, (_, code) =>
      `<pre><code>${escape(code.trim())}</code></pre>`)
    .replace(/<(\/?)(h[1-4]|p|ol|ul|li|center|b|i|small|span|div|table|thead|tbody|tr|th|td|code|br)\b[^>]*>/gi,
      (_, slash, tag) => `<${slash}${/^h/.test(tag) ? "strong" : tag === "center" ? "div" : tag}${!slash && /^h/.test(tag) ? ' class="heading"' : ""}>`)
    .replace(/<\/img>/gi, "")
    .replace(/<img [^>]*?src="([^"]+)"[^>]*>/gi, (_, src) => {
      if (src.includes("i.creativecommons.org")) return "CC BY-SA 4.0";
      if (src.includes("git-transport-v1-")) src = "./img/2016_03_03-git/local-remote.png";
      const file = "/talks/" + src.slice(2);
      const label = alt[basename(src)];
      if (!src.startsWith("./img/") || !label || !existsSync(here("../public" + file)))
        throw Error("Check slide asset " + src);
      return `<img loading="lazy" src="${file}" alt="${label}" lang="en">`;
    })
    .replace(/<a [^>]*?href="([^"]+)"[^>]*>/gi, (_, url) => {
      if (!/^(https?:\/\/|mailto:)/.test(url)) throw Error("Unexpected link " + url);
      return `<a href="${url}">`;
    })
    .replace(/(<br>\s*)+/g, "<br>")
    .replaceAll("<br><i>", "<i>");
}

// These four decks use a two-level tree. Count only the leaves, but keep
// both zero-based Reveal coordinates for old bookmarks.
function slides(file) {
  const html = read("../public/talks/" + file + ".html").replace(/<!--[\s\S]*?-->/g, "");
  const pages = [];
  let x = -1, y = 0, start, depth = 0;
  for (const token of html.matchAll(/<\/?section\b[^>]*>/g)) {
    if (token[0][1] !== "/") {
      if (depth++ === 0) { x++; y = 0; }
      if (depth > 2) throw Error("Unexpected depth in " + file);
      start = token.index + token[0].length;
    } else {
      if (start !== undefined) {
        const content = body(html.slice(start, token.index));
        if (!content || /<(?:script|iframe|style)\b|\s(?:style|on\w+)=/i.test(content))
          throw Error("Check " + file + " slide " + x);
        pages.push([x, y++, content]);
      }
      start = undefined;
      depth--;
    }
  }
  if (depth) throw Error("Unbalanced sections in " + file);
  return pages;
}

const pad = n => String(n).padStart(2, "0");
const items = [];
const panes = [];
for (const [id, file, date, title, size, headline, event] of decks) {
  const parts = slides(file);
  if (parts.length !== size) throw Error("Check slide count for " + file);
  const path = "/talks/" + file + ".html";
  items.push(`<a data-id="${id}" href="${path}"><span class="index">${pad(items.length+1)}</span><span>${title}<small>${date} · ${size} slides</small></span><span class="arrow" aria-hidden="true">↗</span></a>`);
  panes.push(`<section class="deck" id="${id}" aria-label="${title}" data-path="${path}">
    <div class="page cover" data-coord="0/0">
      <div class="poster">
        ${id === "transactions" ? '<img class="event" src="/talks/img/2016_08_09-dev_night-transactions/dev_night-logo.png" alt="/dev/night">' : `<span class="eyebrow">${event}</span>`}
        <h2 lang="de">${headline}</h2>
        <p>Niklas Heer · ${date}</p>
      </div>
      <img src="/${id}.svg" alt="">
    </div>
    ${parts.slice(1).map(([x,y,content]) => `<div class="page content" lang="de" data-coord="${x}/${y}"><div>${content}</div></div>`).join("\n")}
  </section>`);
}
for (const [id, year, event, title, first, second] of sessions) {
  items.push(`<a data-id="${id}" href="#${id}"><span class="index">${pad(items.length+1)}</span><span>${title}<small>${year} · ${event}</small></span><span class="arrow" aria-hidden="true">↗</span></a>`);
  panes.push(`<section class="deck" id="${id}" aria-label="${title}">
    <div class="page content session"><div>
      <span class="eyebrow">${event} · ${year}</span>
      <h2>${title}</h2><p>${first}</p><p>${second}</p>
      <div class="references"><a href="${git}${id}" data-event="source">Session notes ↗</a>
      <a href="${git}${id}/blob/master/Caddyfile.example" data-event="source">Caddyfile ↗</a></div>
      <small>Historical examples for Caddy 0.x. For setup today, see the <a href="https://caddyserver.com/docs/">current docs</a>.</small>
    </div></div>
  </section>`);
}
rmSync(out, { recursive: true, force: true });
cpSync(here("public"), out, { recursive: true });
for (const folder of ["talks", "assets", "vendor"]) {
  cpSync(here("../public/" + folder), here("dist/" + folder), {
    recursive: true,
    filter: path => !basename(path).startsWith(".") && !path.endsWith(".html"),
  });
}
const template = read("index.html")
  .replace("<!--presentations-->", () => items.slice(0, 4).join("\n"))
  .replace("<!--sessions-->", () => items.slice(4).join("\n"))
  .replace("<!--panes-->", () => panes.join("\n"));
writeFileSync(here("dist/index.html"), template);
writeFileSync(here("dist/_redirects"), [
  "/ /index.html 200",
  ...decks.map(([,file]) => `/talks/${file} /talks/${file}.html 200`),
].join("\n") + "\n");
for (const [id, file, , title] of decks)
  writeFileSync(here("dist/talks/" + file + ".html"), template
    .replace("<title>Talks", "<title>" + title)
    .replace('data-start="git"', 'data-start="' + id + '"')
    .replace('href="https://talks.nheer.io/"', `href="https://talks.nheer.io/talks/${file}.html"`));
console.log("Built 117 slides and two session notes.");
