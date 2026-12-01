/* Item card tooltip */

import { createItemEmbed } from "../embeds/item-embed.js";

const DELAY = 300;
const MARGIN = 10;

const state = { anchor: null, tooltip: null, timer: null };

function hide() {
  clearTimeout(state.timer);
  state.tooltip?.remove();
  Object.assign(state, { anchor: null, tooltip: null, timer: null });
}

function position(tooltip, anchor) {
  const target = anchor.getBoundingClientRect();
  const box = tooltip.getBoundingClientRect();
  const left = Math.min(Math.max(MARGIN, target.left + target.width / 2 - box.width / 2), window.innerWidth - box.width - MARGIN);
  const top = target.top - box.height - MARGIN >= MARGIN ? target.top - box.height - MARGIN : target.bottom + MARGIN;
  tooltip.style.left = `${Math.round(left)}px`;
  tooltip.style.top = `${Math.round(top)}px`;
}

async function show(anchor, uuid) {
  const card = await createItemEmbed(uuid, { depth: 2 }).catch(() => null);
  if (!card || state.anchor !== anchor || !anchor.isConnected || !anchor.matches(":hover")) return;
  const tooltip = document.createElement("aside");
  tooltip.className = "ffxiv-item-card-tooltip";
  tooltip.setAttribute("role", "tooltip");
  tooltip.append(card);
  document.body.append(tooltip);
  state.tooltip = tooltip;
  position(tooltip, anchor);
}

export function addItemCardTooltip(anchor, uuid) {
  if (!uuid) return;
  anchor.addEventListener("pointerenter", () => {
    hide();
    state.anchor = anchor;
    state.timer = setTimeout(() => show(anchor, uuid), DELAY);
  });
  anchor.addEventListener("pointerleave", hide);
  anchor.addEventListener("pointerdown", hide);
}
