/* Quest Summary migration */

import { QUEST_PAGE_TYPE } from "../../constants.js";
import { QUEST_STYLES } from "./quest-sheet.js";

const CARD_SELECTOR = ".ffxiv-quest-summary";
const ALIGNMENTS = new Set(["left", "right"]);

function sectionContent(card, selector) {
  const section = card.querySelector(selector);
  const content = section?.querySelector(":scope > .ffxiv-quest-summary__section-content");
  if (content) return content.innerHTML.trim();
  if (!section) return "";
  const clone = section.cloneNode(true);
  clone.querySelector(".ffxiv-quest-summary__section-title, .ffxiv-quest-summary__description-title")?.remove();
  return clone.innerHTML.trim();
}

function legacyLevel(card) {
  if (card.dataset.ffxivQuestLevel) return card.dataset.ffxivQuestLevel.trim();
  const text = String(card.querySelector(".ffxiv-quest-summary__level")?.textContent ?? "");
  return text.replace(/^\s*(?:lv\.?|st\.?|level|stufe)\s*/i, "").trim();
}

function parseCard(card) {
  const style = String(card.dataset.ffxivQuestStyle ?? "").toLowerCase();
  const image = card.querySelector(".ffxiv-quest-summary__image");
  return {
    name: card.querySelector(".ffxiv-quest-summary__title")?.textContent?.trim() || "Quest",
    alignment: String(card.dataset.ffxivQuestAlignment ?? "").toLowerCase(),
    system: {
      level: legacyLevel(card),
      questStyle: Object.hasOwn(QUEST_STYLES, style) ? style : "sidequest",
      image: image?.dataset.ffxivQuestImage || image?.querySelector("img")?.getAttribute("src") || "",
      description: sectionContent(card, ".ffxiv-quest-summary__description"),
      objectives: sectionContent(card, ".ffxiv-quest-summary__objectives"),
      hideObjectives: card.dataset.ffxivQuestHideObjectives === "true"
        || Boolean(card.querySelector(".ffxiv-quest-summary__objectives--hidden")),
    },
  };
}

async function migratePage(page) {
  const holder = document.createElement("div");
  holder.innerHTML = page.text.content;
  const cards = [...holder.querySelectorAll(CARD_SELECTOR)];
  if (!cards.length) return;

  const data = cards.map(parseCard);
  const quests = await page.parent.createEmbeddedDocuments("JournalEntryPage", data.map(({ name, system }, index) => ({
    type: QUEST_PAGE_TYPE,
    name,
    system,
    sort: page.sort + index + 1,
  })));

  cards.forEach((card, index) => {
    const paragraph = document.createElement("p");
    const alignment = data[index].alignment;
    paragraph.textContent = `@Embed[${quests[index].uuid}${ALIGNMENTS.has(alignment) ? ` classes="${alignment}"` : ""}]`;
    card.replaceWith(paragraph);
  });
  await page.update({ "text.content": holder.innerHTML });
  console.info(`FFXIV TTRPG Layout | Moved ${cards.length} Quest Summary card(s) from "${page.name}" into Quest pages.`);
}

export async function migrateQuestSummaries() {
  if (!game.user.isActiveGM) return;
  for (const journal of game.journal) {
    for (const page of journal.pages) {
      if (page.type !== "text" || !String(page.text?.content ?? "").includes("ffxiv-quest-summary")) continue;
      try {
        await migratePage(page);
      } catch (error) {
        console.warn(`FFXIV TTRPG Layout | Unable to migrate Quest Summaries in "${page.name}"`, error);
      }
    }
  }
}
