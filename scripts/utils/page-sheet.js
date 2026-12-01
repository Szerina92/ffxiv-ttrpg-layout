/* Page sheets */

import { MODULE_ID } from "../constants.js";
import { enrich } from "./enrich.js";

const { DocumentSheetConfig } = foundry.applications.apps;
const { JournalEntryPageHandlebarsSheet } = foundry.applications.sheets.journal;

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/sheets`;

const PARTIALS = {
  ffxivPageRich: `${TEMPLATE_PATH}/partials/page-rich.hbs`,
  ffxivPageCounter: `${TEMPLATE_PATH}/partials/page-counter.hbs`,
};

export const PAGE_VIEWS = {};

export async function richField(name, raw, page) {
  const value = String(raw ?? "");
  return { name, raw: value, html: value.trim() ? await enrich(value, page) : "" };
}

async function setCounter(control, next) {
  const box = control.closest("[data-ffxiv-counter-page]");
  const page = await fromUuid(box?.dataset.ffxivCounterPage ?? "");
  if (!page?.isOwner) return;
  const [key, ...rest] = box.dataset.ffxivCounterField.split(".");
  const source = foundry.utils.deepClone(page._source.system[key]);
  const path = rest.join(".");
  const current = Number(path ? foundry.utils.getProperty(source, path) : source) || 0;
  const value = Math.max(0, Math.trunc(next(current)) || 0);
  if (!path) return page.update({ [`system.${key}`]: value });
  foundry.utils.setProperty(source, path, value);
  return page.update({ [`system.${key}`]: source });
}

export function pageEditParts(template, classes = []) {
  const { header, footer } = JournalEntryPageHandlebarsSheet.EDIT_PARTS ?? {};
  return { ...(header && { header }), content: { template, classes }, ...(footer && { footer }) };
}

export const PAGE_COUNTER_ACTIONS = {
  ffxivCounterStep: (event, button) => setCounter(button, current => current + Number(button.dataset.ffxivCounterStep)),
};

export function onCounterInput(event) {
  const input = event.target.closest?.("input[data-ffxiv-counter-input]");
  if (input) setCounter(input, () => Number(input.value));
}

export class FFXIVPageSheet extends JournalEntryPageHandlebarsSheet {
  static DEFAULT_OPTIONS = {
    position: { width: 760, height: 820 },
    window: { resizable: true },
    form: { submitOnChange: true, submitOnClose: true },
    actions: PAGE_COUNTER_ACTIONS,
  };

  static buildContext = async () => ({});

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    return {
      ...context,
      page: this.page,
      pageUuid: this.page?.uuid ?? "",
      editable: !this.isView && Boolean(this.page?.isOwner),
      ...(await this.constructor.buildContext(this.page)),
    };
  }

  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    this.element.addEventListener("change", onCounterInput);
  }

  async _onRender(context, options) {
    await super._onRender(context, options);
    this.element.classList.toggle("ffxiv-page--edit", !this.isView);
  }

  static register(type, dataModel, { journalView = true } = {}) {
    Object.assign(CONFIG.JournalEntryPage.dataModels, { [type]: dataModel });
    DocumentSheetConfig.registerSheet(JournalEntryPage, MODULE_ID, this, {
      types: [type],
      makeDefault: true,
      label: `TYPES.JournalEntryPage.${type}`,
    });
    foundry.applications.handlebars.loadTemplates(PARTIALS);
    if (!journalView) return;
    const template = this.VIEW_PARTS.content.template;
    PAGE_VIEWS[type] = { template, buildContext: this.buildContext };
    foundry.applications.handlebars.loadTemplates([template]);
  }
}
