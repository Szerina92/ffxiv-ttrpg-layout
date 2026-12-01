/* Themes */

import { MODULE_ID } from "./constants.js";
import { isPaperChatCardsEnabled, isPaperThemeEnabled } from "./settings.js";

function applyTheme() {
  const paperTheme = isPaperThemeEnabled();
  const paperChat = isPaperChatCardsEnabled();
  if (paperTheme) CONFIG.theme = "paper";
  document.body.classList.toggle("ffxiv-paper-theme", paperTheme);
  document.body.classList.toggle("ffxiv-paper-chat", paperChat);
  if (!paperTheme && !paperChat) return;

  const parchment = foundry.utils.getRoute(`modules/${MODULE_ID}/images/pergament.webp`);
  document.body.style.setProperty("--ffxiv-paper-parchment", `url("${parchment}")`);
}

export function registerThemes() {
  Hooks.once("ready", applyTheme);
}
