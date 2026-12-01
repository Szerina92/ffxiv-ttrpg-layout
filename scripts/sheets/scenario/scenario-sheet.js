/* Scenario Outline sheet */

import { MODULE_ID, SCENARIO_PAGE_TYPE } from "../../constants.js";
import { localize } from "../../i18n.js";
import { FFXIVPageSheet, pageEditParts, richField } from "../../utils/page-sheet.js";

const VIEW_TEMPLATE = `modules/${MODULE_ID}/templates/sheets/scenario/scenario-view.hbs`;

const SECTIONS = ["hooks", "obstacles", "solutions", "dilemmas", "causes", "outcomes"];

class ScenarioPageDataModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const { HTMLField } = foundry.data.fields;
    return Object.fromEntries(SECTIONS.map(key => [key, new HTMLField({ required: false, blank: true, initial: "" })]));
  }
}

async function buildScenarioContext(page) {
  const sections = await Promise.all(SECTIONS.map(async key => ({
    key,
    label: localize(`FFXIVTTRPGLayout.Scenario.${key}`),
    field: await richField(`system.${key}`, page?.system?.[key], page),
  })));
  return { sections };
}

class FFXIVScenarioSheet extends FFXIVPageSheet {
  static DEFAULT_OPTIONS = { classes: ["ffxiv-ttrpg-layout", "ffxiv-scenario-page"] };
  static VIEW_PARTS = { content: { template: VIEW_TEMPLATE, root: true } };
  static EDIT_PARTS = pageEditParts(`modules/${MODULE_ID}/templates/sheets/scenario/scenario-edit.hbs`, ["standard-form"]);
  static buildContext = buildScenarioContext;
}

export function registerScenarioSheet() {
  FFXIVScenarioSheet.register(SCENARIO_PAGE_TYPE, ScenarioPageDataModel);
}
