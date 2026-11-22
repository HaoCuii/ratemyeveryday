// Rating → colour. 1 is red, 10 is green, passing through amber; the middle is lifted so yellow doesn't go muddy.

/**
 * Position along the red → green gradient (0 → 1). 5 sits at the yellow midpoint (where 6 used to be),
 * so 1–5 spread over the red half and 5–10 over the green half.
 */
const MID = 5, MID_T = 5 / 9;
const pos = (r: number) => (r <= MID ? ((r - 1) / (MID - 1)) * MID_T : MID_T + ((r - MID) / (10 - MID)) * (1 - MID_T));

export const hue = (r: number) => 25 + pos(r) * 120;
export const lightness = (r: number) => 0.64 + 0.12 * Math.sin(pos(r) * Math.PI);

/** A CSS colour that follows the theme's --lshift. */
export const cssColor = (r: number) => `oklch(calc(${lightness(r).toFixed(3)} + var(--lshift)) .16 ${hue(r)})`;

/** Set the custom properties `.heat` / `.cell[data-r]` read, and tag the element with its rating. */
export function paint(el: HTMLElement, r: number) {
  el.style.setProperty("--h", String(hue(r)));
  el.style.setProperty("--L", lightness(r).toFixed(3));
  el.dataset.r = String(r);
}

export const clampRating = (a: number) => Math.max(1, Math.min(10, Math.round(a)));
