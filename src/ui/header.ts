import { cssColor } from "../lib/color";
import { THIS_YEAR } from "../lib/dates";
import { $, avatar, h } from "../lib/dom";
import { prefs } from "../lib/storage";
import type { LayoutType } from "../lib/types";
import { LOCAL, S, browserOnly, emit, firstName, nameOf, profileOf, signedIn } from "../state";
import { miniStrip, openFriends, view } from "./friends-panel";
import { openSignIn } from "./signin";

export function renderHeader() {
  // layout + account controls
  document.querySelectorAll<HTMLButtonElement>("[data-lay]").forEach(b =>
    b.setAttribute("aria-pressed", String(b.dataset.lay === S.layout.type)));
  $("customWrap").hidden = S.layout.type !== "custom";
  const n = $<HTMLInputElement>("customN");
  if (document.activeElement !== n) n.value = String(S.layout.n);
  $<HTMLInputElement>("numToggle").checked = S.nums;
  $("acct").hidden = !signedIn();
  $("signInTop").hidden = !browserOnly();
  if (S.profile) {
    $("acctHandle").textContent = "@" + S.profile.handle;
    const img = $<HTMLImageElement>("acctImg");
    img.hidden = !S.profile.avatar_url;
    if (S.profile.avatar_url) img.src = S.profile.avatar_url;
  }

  // title + year
  $("title").replaceChildren(S.viewing ? `${firstName(S.viewing)}’s ` : "Your ", h("b", {}, String(S.year)));
  $("yearLabel").textContent = String(S.year);
  $<HTMLButtonElement>("nextYear").disabled = S.year >= THIS_YEAR;
  $<HTMLButtonElement>("prevYear").disabled = S.year <= 2000;

  // status line
  $("notice").hidden = !S.notice;
  $("notice").textContent = S.notice;

  renderPeople();
}

const chipCls = "inline-flex max-w-full items-center gap-2 border border-line bg-surface py-[5px] pr-2.5 pl-[5px] text-[13px]";
const addCls = "inline-flex items-center gap-2 border border-dashed border-line bg-surface px-3 py-[5px] text-[13px] text-muted hover:text-fg";

function renderPeople() {
  const el = $("people");
  // signed out: your browser grid, plus a Friends button that asks you to sign in
  if (browserOnly()) {
    el.hidden = false;
    const me = h("span", { class: chipCls }, h("span", {}, nameOf(LOCAL)), miniStrip(S.days[LOCAL] ?? {}));
    const add = h("button", { type: "button", id: "addFriend", class: addCls }, "+ Friends");
    add.addEventListener("click", () => openSignIn());
    return el.replaceChildren(me, add);
  }
  el.hidden = !signedIn();
  if (!signedIn() || !S.me) return el.replaceChildren();

  // one button: whose grid is showing, how many friends, and any requests waiting. Everything else is in its menu.
  const who = S.viewing ?? S.me;
  const p = S.viewing ? profileOf(S.viewing) : S.profile;
  const count = S.friends.length;
  const sw = h("button", { type: "button", id: "addFriend", "aria-haspopup": "dialog", class: chipCls + " hover:border-fg" },
    avatar(p?.avatar_url),
    h("span", { class: "max-w-[160px] truncate" }, S.viewing ? nameOf(S.viewing) : "You"),
    miniStrip(S.days[who] ?? {}),
    h("span", { class: "border-l border-line pl-2 text-muted" }, count ? `${count} friend${count === 1 ? "" : "s"}` : "+ Friends"),
    S.incoming.length ? h("span", { class: "bg-fg px-1.5 font-mono text-[11px] text-bg", title: "Friend requests" }, String(S.incoming.length)) : null,
  );
  sw.append(chevron());
  sw.addEventListener("click", () => openFriends(sw));

  const back = S.viewing ? h("button", { type: "button", class: "px-0.5 py-1 text-[13px] text-muted underline decoration-line underline-offset-3 hover:text-fg" }, "Back to yours") : null;
  back?.addEventListener("click", () => void view(null));

  el.replaceChildren(sw, ...(back ? [back] : []));
}

function chevron() {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 10 6");
  svg.setAttribute("class", "w-2.5 text-muted");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(ns, "path");
  path.setAttribute("d", "M1 1l4 4 4-4");
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.5");
  svg.append(path);
  return svg;
}

export function bindHeader(changeYear: (dir: 1 | -1) => void) {
  document.querySelectorAll<HTMLButtonElement>("[data-lay]").forEach(b =>
    b.addEventListener("click", () => {
      S.layout.type = b.dataset.lay as LayoutType;
      prefs.set("everyday.layout", S.layout);
      emit();
    }));
  $<HTMLInputElement>("customN").addEventListener("change", e => {
    const input = e.target as HTMLInputElement;
    S.layout.n = Math.max(3, Math.min(60, parseInt(input.value, 10) || 19));
    prefs.set("everyday.layout", S.layout);
    emit();
  });
  $<HTMLInputElement>("numToggle").addEventListener("change", e => {
    S.nums = (e.target as HTMLInputElement).checked;
    prefs.set("everyday.numbers", S.nums);
    emit();
  });
  $("prevYear").addEventListener("click", () => changeYear(-1));
  $("nextYear").addEventListener("click", () => { if (S.year < THIS_YEAR) changeYear(1); });

  // brand mark: nine little rating squares
  $("brandMark").replaceChildren(...[2, 5, 9, 7, 10, 4, 8, 6, 9].map(r => {
    const i = h("i", { class: "size-1.5" });
    i.style.background = cssColor(r);
    return i;
  }));
}
