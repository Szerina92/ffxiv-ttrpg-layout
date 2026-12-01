/* Quest page sheet */

import { MODULE_ID, QUEST_PAGE_TYPE } from "../../constants.js";
import { localize } from "../../i18n.js";
import { FFXIVPageSheet, pageEditParts, richField } from "../../utils/page-sheet.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/sheets/quest`;
const VIEW_TEMPLATE = `${TEMPLATE_PATH}/quest-view.hbs`;
const ICON_PATH = `modules/${MODULE_ID}/images/Icons`;

export const QUEST_STYLES = Object.freeze({
  none: { label: "FFXIV.None", image: "" },
  sidequest: { label: "FFXIVTTRPGLayout.Quest.Styles.sidequest", image: `${ICON_PATH}/Sidequest1_Icon.png` },
  mainquest: { label: "FFXIVTTRPGLayout.Quest.Styles.mainquest", image: `${ICON_PATH}/Mainquest1_Icon.png` },
  guildhest: { label: "FFXIVTTRPGLayout.Quest.Styles.guildhest", image: `${ICON_PATH}/Guildhest1_Icon.png` },
  levequest: { label: "FFXIVTTRPGLayout.Quest.Styles.levequest", image: `${ICON_PATH}/Levequest1_Icon.png` },
});

class QuestPageDataModel extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["FFXIVTTRPGLayout.Quest"];

  static defineSchema() {
    const { BooleanField, FilePathField, HTMLField, StringField } = foundry.data.fields;
    return {
      level: new StringField({ required: true, blank: true, initial: "" }),
      questStyle: new StringField({
        required: true,
        initial: "sidequest",
        choices: Object.fromEntries(Object.entries(QUEST_STYLES).map(([key, style]) => [key, style.label])),
      }),
      image: new FilePathField({ categories: ["IMAGE"], required: false, blank: true, initial: "" }),
      description: new HTMLField({ required: false, blank: true, initial: "" }),
      objectives: new HTMLField({ required: false, blank: true, initial: "" }),
      hideObjectives: new BooleanField({ initial: false }),
    };
  }

  async toEmbed(config, options = {}) {
    const embed = new foundry.applications.elements.HTMLDocumentEmbedElement();
    embed.classList.add("ffxiv-quest-embed");
    embed.innerHTML = await foundry.applications.handlebars.renderTemplate(VIEW_TEMPLATE, await buildQuestContext(this.parent));
    return embed;
  }
}

async function buildQuestContext(page) {
  const system = page.system;
  const style = QUEST_STYLES[system.questStyle] ?? QUEST_STYLES.none;
  const description = await richField("system.description", system.description, page);
  const objectives = await richField("system.objectives", system.objectives, page);
  return {
    systemFields: system.schema.fields,
    description,
    objectives,
    quest: {
      name: page.name,
      level: `${localize("FFXIVTTRPGLayout.Quest.LevelPrefix")} ${system.level || "00"}`,
      style: style.image ? { image: style.image, label: localize(style.label) } : null,
      image: system.image,
      description: description.html,
      objectives: system.hideObjectives ? "" : objectives.html,
      showObjectives: !system.hideObjectives,
    },
  };
}

class FFXIVQuestSheet extends FFXIVPageSheet {
  static DEFAULT_OPTIONS = {
    classes: ["ffxiv-ttrpg-layout", "ffxiv-quest-page"],
    position: { width: 620, height: 760 },
  };

  static VIEW_PARTS = { content: { template: VIEW_TEMPLATE, root: true } };
  static EDIT_PARTS = pageEditParts(`${TEMPLATE_PATH}/quest-edit.hbs`, ["standard-form"]);
  static buildContext = buildQuestContext;
}

export function registerQuestSheet() {
  FFXIVQuestSheet.register(QUEST_PAGE_TYPE, QuestPageDataModel);
}
