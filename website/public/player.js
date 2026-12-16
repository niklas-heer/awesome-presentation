import { count } from "./count.js";

const one = selector => document.querySelector(selector);
const decks = [...document.querySelectorAll(".deck")];
const links = [...document.querySelectorAll(".program a")];
const player = one("#player");
const stage = one("#stage");
const seek = one("#seek");
const expand = one("#expand");
const prev = one("#prev");
const next = one("#next");
const notice = one("#notice");
const source = one("#source");
const pad = n => String(n).padStart(2, "0");
const initial = decks.find(deck => deck.id === document.documentElement.dataset.start);
let current;
let index;
let messageTimer;

function show(deck, step) {
  current = deck;
  index = Math.max(0, Math.min(step, deck.children.length - 1));
  const size = deck.children.length;
  const name = deck.getAttribute("aria-label");
  for (const item of decks) item.hidden = item !== deck;
  for (const link of links) {
    const active = link.dataset.id === deck.id;
    if (active) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
    link.querySelector(".arrow").textContent = active ? "●" : "↗";
  }
  for (const [i, page] of [...deck.children].entries()) page.hidden = index !== i;
  deck.children[index].scrollTop = 0;
  one("#title").textContent = name;
  one(".transport").hidden = one(".keys").hidden = one(".swipe").hidden = size === 1;
  one("#position").textContent = pad(index + 1) + " / " + pad(size);
  seek.max = size;
  seek.value = index + 1;
  prev.disabled = index === 0;
  next.disabled = index === size - 1;
  notice.textContent = size === 1 ? name : `${name}, slide ${index + 1} of ${size}`;
  source.href = "https://github.com/niklas-heer/" + (deck.dataset.path ?
    "awesome-presentation/blob/master/public" + deck.dataset.path : deck.id);
  document.title = name + " · Niklas Heer";
}

function follow() {
  const part = location.hash.slice(1).split("/");
  // Reveal uses #/horizontal/vertical. Inline fragments are all visible.
  if (!part[0] && part[1]) {
    const coord = Number(part[1]) + "/" + Number(part[2] || 0);
    const step = [...initial.children].findIndex(page => page.dataset.coord === coord);
    show(initial, step);
  } else {
    const deck = decks.find(item => item.id === part[0]) ?? initial;
    show(deck, /^\d+$/.test(part[1]) ? Number(part[1]) - 1 : 0);
  }
}
function address() {
  if (location.pathname === current.dataset.path || location.pathname + '.html' === current.dataset.path)
    return "#/" + current.children[index].dataset.coord;
  return "/#" + current.id + (current.dataset.path ? "/" + (index + 1) : "");
}
function move(step) {
  if (step < 0 || step >= current.children.length || step === index) return;
  show(current, step);
  history.replaceState(null, "", address());
  count("slide");
}
for (const link of links) {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.shiftKey || event.altKey || event.metaKey) return;
    event.preventDefault();
    const deck = document.getElementById(link.dataset.id);
    show(deck, 0);
    history.pushState(null, "", address());
    stage.focus({ preventScroll: true });
    player.scrollIntoView({ block: "nearest" });
    count(deck.dataset.path ? "open" : "session");
  });
}
prev.onclick = () => move(index - 1);
next.onclick = () => move(index + 1);
seek.oninput = () => move(Number(seek.value) - 1);

function enlarged(on) {
  player.classList.toggle("expanded", on);
  for (const item of document.querySelectorAll("header, .intro, .program, .help, footer"))
    item.inert = on;
  expand.setAttribute("aria-pressed", String(on));
  expand.title = on ? "Exit fullscreen (Esc)" : "Fullscreen (F)";
  expand.setAttribute("aria-label", on ? "Exit fullscreen" : "Fullscreen");
  if (on) count("fullscreen");
}
async function toggle() {
  const on = !player.classList.contains("expanded");
  if (on && player.requestFullscreen) {
    try { await player.requestFullscreen(); } catch { /* use the viewport */ }
  } else if (document.fullscreenElement) await document.exitFullscreen();
  enlarged(on);
}
expand.onclick = toggle;
document.addEventListener("fullscreenchange", () => enlarged(document.fullscreenElement === player));
document.addEventListener("keydown", event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (event.key === "Escape" && player.classList.contains("expanded")) return toggle();
  if (event.key.toLowerCase() === "f") return toggle();
  if (event.target === seek || !current.dataset.path) return;
  if (event.key === "ArrowRight") move(index + 1);
  else if (event.key === "ArrowLeft") move(index - 1);
  else if (event.key === "Home") move(0);
  else if (event.key === "End") move(current.children.length - 1);
  else return;
  event.preventDefault();
});
let touch;
stage.addEventListener("touchstart", event => {
  touch = event.touches.length === 1 ? event.touches[0] : null;
}, { passive: true });
stage.addEventListener("touchend", event => {
  if (!touch) return;
  const end = event.changedTouches[0];
  const dx = end.clientX - touch.clientX;
  if (Math.abs(dx) > 48 && Math.abs(dx) > 2 * Math.abs(end.clientY - touch.clientY))
    move(index - Math.sign(dx));
  touch = null;
});
one("#copy").onclick = async () => {
  let text;
  try {
    await navigator.clipboard.writeText(new URL(address(), location.href).href);
    text = "Link copied";
  } catch {
    text = "Copy the address from your browser";
  }
  const toast = one("#toast");
  notice.textContent = toast.textContent = text;
  toast.hidden = false;
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => toast.hidden = true, 2800);
};
document.documentElement.classList.add("enhanced");
window.addEventListener("hashchange", follow);
follow();
