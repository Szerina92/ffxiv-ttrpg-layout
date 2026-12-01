/* Module entry point */

import "./babele.js";
import { registerSettings } from "./settings.js";
import { loadDetectionTerms } from "./detection-terms.js";
import { registerJournalSheet } from "./sheets/journal/journal-sheet.js";
import { registerClassSummarySheet } from "./sheets/class-summary/class-summary-sheet.js";
import { registerScenarioSheet } from "./sheets/scenario/scenario-sheet.js";
import { registerChallengeSheet } from "./sheets/challenge/challenge-sheet.js";
import { registerQuestSheet } from "./sheets/quest/quest-sheet.js";
import { migrateQuestSummaries } from "./sheets/quest/quest-migration.js";
import { registerItemEmbed } from "./embeds/item-embed.js";
import { registerAbilityEmbed } from "./embeds/ability-embed.js";
import { registerTraitEmbed } from "./embeds/trait-embed.js";
import { registerEmbed } from "./embeds/embed.js";
import { registerNPCEmbed } from "./embeds/npc-embed.js";
import { registerPetEmbed } from "./embeds/pet-embed.js";
import { registerTableEmbed } from "./embeds/table-embed.js";
import { registerChatCards } from "./embeds/chat-card.js";
import { activateIconLinks } from "./utils/icon-click.js";
import { activateCardDrag } from "./utils/card-drag.js";
import { activateItemLinkMarking } from "./utils/enrich.js";
import { activateLinkTooltips } from "./utils/link-tooltip.js";
import { activateHotbarDetection } from "./utils/auto-links.js";
import { registerRuleColors } from "./rule-colors.js";
import { registerEditorMenu } from "./editor-menu.js";
import { registerCompendiumToc } from "./toc/toc.js";
import { registerThemes } from "./themes.js";
import { registerActorSheet } from "./sheets/actor-sheet.js";
import { registerAdventurerSheet } from "./sheets/adventurer/adventurer-sheet.js";
import { registerNPCSheet } from "./sheets/npc/npc-sheet.js";
import { refreshPagePointers } from "./page-pointer.js";
import { preloadPageChangeSound } from "./page-change-sound.js";

Hooks.once("init", async () => {
  loadDetectionTerms();
  registerAdventurerSheet();
  registerNPCSheet();

  await foundry.applications.handlebars.loadTemplates({
    ffxivCard: "modules/ffxiv-ttrpg-layout/templates/sheets/partials/ffxivCard.hbs",
    ffxivTraitCard: "modules/ffxiv-ttrpg-layout/templates/sheets/partials/ffxivTraitCard.hbs",
    ffxivPetCard: "modules/ffxiv-ttrpg-layout/templates/sheets/partials/ffxivPetCard.hbs",
    ffxivNpcEmbedAbility: "modules/ffxiv-ttrpg-layout/templates/embeds/parts/npc-ability.hbs",
    ffxivNpcAbilityDetail: "modules/ffxiv-ttrpg-layout/templates/embeds/parts/npc-ability-detail.hbs",
    ffxivTocGroup: "modules/ffxiv-ttrpg-layout/templates/toc/toc-group.hbs",
  });

  registerSettings({ onPagePointerChange: refreshPagePointers });

  registerJournalSheet();
  registerRuleColors();
  registerClassSummarySheet();
  registerScenarioSheet();
  registerChallengeSheet();
  registerQuestSheet();
  registerEditorMenu();
  registerCompendiumToc();
  registerThemes();
  registerActorSheet();

  registerItemEmbed();
  registerAbilityEmbed();
  registerTraitEmbed();
  registerNPCEmbed();
  registerPetEmbed();
  registerTableEmbed();
  registerEmbed();
  registerChatCards();

  preloadPageChangeSound();
});

Hooks.once("ready", () => {
  activateIconLinks();
  activateCardDrag();
  activateItemLinkMarking();
  activateLinkTooltips();
  activateHotbarDetection();
  migrateQuestSummaries();
});
