/* Universal embed */

import { embedPattern, enrichEmbed, pickPosition } from "../utils/enricher-options.js";
import { isAbilityType } from "../utils/ability-data.js";
import { QUEST_PAGE_TYPE } from "../constants.js";
import { createAbilityEmbed } from "./ability-embed.js";
import { createItemEmbed } from "./item-embed.js";
import { createTraitEmbed } from "./trait-embed.js";
import { createNpcEmbed, renderNpcEmbeds } from "./npc-embed.js";
import { createPetEmbed } from "./pet-embed.js";
import { createTableEmbed } from "./table-embed.js";

async function createEmbed({ uuid, label, options, depth }) {
  if (typeof uuid !== "string" || !uuid.trim()) return null;

  let document = null;
  try {
    document = await fromUuid(uuid.trim());
  } catch (error) {
    console.warn("FFXIV TTRPG Layout | Unable to resolve Embed UUID:", uuid, error);
    return null;
  }
  if (!document) return null;

  const position = pickPosition(options);

  switch (document.documentName) {
    case "Item":
      if (isAbilityType(document.type)) return createAbilityEmbed(uuid, { label, options, depth });
      if (document.type === "trait") return createTraitEmbed(uuid, { label, options, depth });
      return createItemEmbed(uuid, { label, depth });
    case "Actor": {
      if (document.type === "pet") return createPetEmbed(uuid, { label, position, depth });
      return createNpcEmbed(uuid, { label, options, depth });
    }
    case "JournalEntryPage":
      if (document.type !== QUEST_PAGE_TYPE) return null;
      return document.toEmbed({ classes: position === "center" ? "" : position });
    case "RollTable":
      return createTableEmbed(uuid, { label, position, depth });
    default:
      return null;
  }
}

export function registerEmbed() {
  CONFIG.TextEditor.enrichers.push({
    id: "ffxiv-embed",
    pattern: embedPattern("FFXIV"),
    onRender: renderNpcEmbeds,
    replaceParent: true,
    enricher: (match, enrichOptions) => enrichEmbed(match, enrichOptions, createEmbed),
  });
}
