import { ensureYear } from "../data/days";
import { acceptFriend, findByHandle, loadFriendships, removeFriend, requestFriend, toHandle } from "../data/friends";
import { cssColor } from "../lib/color";
import { keyOf, NOW } from "../lib/dates";
import { $, avatar, h } from "../lib/dom";
import type { Entries, Profile } from "../lib/types";
import { S, emit, nameOf, onChange, profileOf } from "../state";
import { closePops, openPop } from "./popover";
import { hideTip } from "./tooltip";

type Action = [label: string, run: () => Promise<unknown>, primary?: boolean];

let hits: Profile[] = [];
let seq = 0;
const search = () => $<HTMLInputElement>("friendSearch");

/** Last seven days as a tiny strip of squares. */
export function miniStrip(entries: Entries) {
  const cells = Array.from({ length: 7 }, (_, i) => {
    const e = entries[keyOf(new Date(NOW.getFullYear(), NOW.getMonth(), NOW.getDate() - (6 - i)))];
    const c = h("i", { class: "size-[5px] bg-empty" });
    if (e) c.style.background = cssColor(e.r);
    return c;
  });
  return h("span", { class: "inline-grid grid-cols-[repeat(7,5px)] gap-[1.5px]", "aria-hidden": "true" }, ...cells);
}

/** Put someone's grid on screen (null = mine). */
export async function view(uid: string | null) {
  S.viewing = uid;
  hideTip();
  emit();
  if (uid) await ensureYear([uid], S.year);
}

export function openFriends(anchor: Element) {
  search().value = "";
  hits = [];
  $("myHandleLine").textContent = S.profile ? `Your handle: @${S.profile.handle}` : "";
  renderList();
  openPop($("friendPop"), anchor);
  // on phones the keyboard would cover the list, so only jump into the search box with a mouse
  if (matchMedia("(hover: hover)").matches) setTimeout(() => search().focus(), 0);
  void loadFriendships().then(() => { if (!$("friendPop").hidden) renderList(); });
}

function buttons(actions: Action[]) {
  return actions.map(([text, run, primary]) => {
    const b = h("button", {
      type: "button",
      class: primary ? "border border-fg bg-fg px-3 py-1.5 text-[13px] text-bg" : "border border-line bg-surface px-3 py-1.5 text-[13px]",
    }, text);
    b.addEventListener("click", async () => { b.disabled = true; await run(); renderList(); });
    return b;
  });
}

function row(id: string, sub: string | null, actions: Action[]) {
  const p = profileOf(id);
  return h("div", { class: "flex items-center gap-2.5 p-1.5 hover:bg-bg" },
    avatar(p.avatar_url, "size-[26px] shrink-0"),
    h("div", { class: "min-w-0 flex-1" },
      h("div", { class: "truncate" }, p.name || "@" + (p.handle ?? "someone")),
      h("small", { class: "font-mono text-[11.5px] text-muted" }, sub ?? (p.handle ? "@" + p.handle : ""))),
    h("div", { class: "flex gap-1.5" }, ...buttons(actions)));
}

/** A person whose grid you can open: click the row to view it. */
function personRow(id: string, isMe: boolean) {
  const current = isMe ? !S.viewing : S.viewing === id;
  const p = isMe ? S.profile : profileOf(id);
  const open = h("button", {
    type: "button",
    "aria-current": current ? "true" : undefined,
    class: "flex min-w-0 flex-1 items-center gap-2.5 p-1.5 text-left",
  },
    avatar(p?.avatar_url, "size-[26px] shrink-0"),
    h("span", { class: "min-w-0 flex-1 truncate" }, isMe ? "You" : nameOf(id)),
    miniStrip(S.days[id] ?? {}));
  open.addEventListener("click", () => { closePops(); void view(isMe ? null : id); });

  const remove = isMe ? null : h("button", {
    type: "button",
    "aria-label": `Remove ${nameOf(id)}`,
    title: "Remove friend",
    class: "px-2 py-1 text-[12px] text-faint opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-fg [@media(hover:none)]:opacity-100",
  }, "Remove");
  remove?.addEventListener("click", async () => {
    remove.disabled = true;
    if (S.viewing === id) await view(null);
    await removeFriend(id);
    renderList();
  });

  return h("div", { class: `group flex items-center gap-1 ${current ? "bg-bg shadow-[inset_2px_0_0_var(--fg)]" : "hover:bg-bg"}` }, open, remove);
}

const heading = (t: string) => h("div", { class: "px-1.5 pt-1.5 pb-0.5 text-[11px] tracking-[.06em] text-faint uppercase" }, t);
const empty = (t: string) => h("div", { class: "p-1.5 text-[12.5px] text-muted" }, t);

function renderList() {
  const out: Node[] = [];
  const q = search().value.trim();
  if (q) {
    out.push(heading("Result"));
    if (!hits.length) out.push(empty(toHandle(q) ? `No one has the handle @${toHandle(q)}.` : "Type their full @handle."));
    for (const { id } of hits) {
      if (S.friends.includes(id)) out.push(row(id, "Friends", []));
      else if (S.outgoing.includes(id)) out.push(row(id, "Request sent", [["Cancel", () => removeFriend(id)]]));
      else if (S.incoming.includes(id)) out.push(row(id, "Wants to be friends", [["Accept", () => acceptFriend(id), true]]));
      else out.push(row(id, null, [["Add", () => requestFriend(id), true]]));
    }
  } else {
    if (S.incoming.length) {
      out.push(heading("Requests"));
      for (const id of S.incoming) out.push(row(id, null, [["Decline", () => removeFriend(id)], ["Accept", () => acceptFriend(id), true]]));
    }
    out.push(heading("Grids"));
    if (S.me) out.push(personRow(S.me, true));
    for (const id of S.friends) out.push(personRow(id, false));
    if (!S.friends.length) out.push(empty("No friends yet. Search for someone’s @handle above, or send them yours."));
    if (S.outgoing.length) {
      out.push(heading("Sent"));
      for (const id of S.outgoing) out.push(row(id, "Waiting for them to accept", [["Cancel", () => removeFriend(id)]]));
    }
  }
  $("friendList").replaceChildren(...out);
}

export function bindFriendsPanel() {
  // live updates (an accept, a new request) refresh the open panel, unless someone is mid-search
  onChange(() => { if (!$("friendPop").hidden && !search().value.trim()) renderList(); });
  search().addEventListener("input", async () => {
    const mine = ++seq;
    // wait for a pause in typing so a partial handle that happens to exist doesn't flash up mid-word
    await new Promise(r => setTimeout(r, 400));
    if (mine !== seq) return;
    const found = await findByHandle(search().value);
    if (mine !== seq) return; // a newer keystroke already answered
    hits = found ? [found] : [];
    renderList();
  });
}
