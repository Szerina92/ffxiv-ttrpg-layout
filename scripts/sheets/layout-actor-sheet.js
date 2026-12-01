/* Layout actor sheets */

import { MODULE_ID } from "../constants.js";

const FOREIGN_THEMES = ["dark_theme", "light_theme", "blue_theme", "paper_theme"];
const CONTROL_SELECTOR = ".ffxiv-sheet-control";
const ITEM_ACTION_SELECTOR = "[data-ffxiv-item-action][data-item-id]";

function createLayoutActorSheet(Base) {
  const setWindowPosition = Object.getPrototypeOf(Base.prototype).setPosition;

  return class FFXIVLayoutActorSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["ffxiv-layout-sheet"],
    };

    _clampPosition(position) {
      return position;
    }

    setPosition(position = {}) {
      return setWindowPosition.call(this, this._clampPosition({ ...position }));
    }

    _getSheetClasses() {
      return ["ffxiv", "sheet", "actor"];
    }

    _getHotbarSources() {
      return [[ITEM_ACTION_SELECTOR, source => this.actor.items.get(source.dataset.itemId)]];
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      this.element.classList.remove(...FOREIGN_THEMES);
      this.#placeControls();
      this.#activateItemActions();
      this.#activateHotbarDrag();
    }

    #placeControls() {
      const header = this.element.querySelector(":scope > .window-header");
      if (!header) return;
      header.querySelectorAll(CONTROL_SELECTOR).forEach(control => control.remove());
      const anchor = header.querySelector("button, [data-action]");
      for (const control of this.element.querySelectorAll(`.window-content ${CONTROL_SELECTOR}`)) header.insertBefore(control, anchor);
    }

    #activateItemActions() {
      for (const source of this.element.querySelectorAll(ITEM_ACTION_SELECTOR)) {
        source.addEventListener("click", event => {
          if (event.target.closest(".ability-delete")) return;
          return this._isActorEditMode() ? this._renderItem(event) : this._rollItem(event);
        });
      }
    }

    #activateHotbarDrag() {
      if (!this.actor.isOwner) return;
      for (const [selector, resolve] of this._getHotbarSources()) {
        for (const source of this.element.querySelectorAll(selector)) {
          const handle = source.querySelector("img") ?? source;
          handle.setAttribute("draggable", "true");
          handle.addEventListener("dragstart", event => {
            event.stopPropagation();
            const item = resolve(source);
            if (!item?.toDragData) return;
            event.dataTransfer.setData("text/plain", JSON.stringify(item.toDragData()));
            event.dataTransfer.effectAllowed = "copy";
          });
        }
      }
    }
  };
}

function systemActorSheet(type) {
  const entries = Object.values(CONFIG.Actor.sheetClasses?.[type] ?? {});
  return entries.find(entry => entry.cls?.name === "FFXIVActorSheet")?.cls ?? null;
}

export function registerLayoutActorSheet({ type, id, label, partials, create }) {
  if (partials) foundry.applications.handlebars.loadTemplates(partials);

  Hooks.once("ready", () => {
    const Base = systemActorSheet(type);
    if (!Base) {
      console.warn(`FFXIV TTRPG Layout | FFXIV actor sheet not found, ${id} not registered`);
      return;
    }
    foundry.applications.apps.DocumentSheetConfig.registerSheet(Actor, MODULE_ID, create(createLayoutActorSheet(Base)), {
      types: [type],
      makeDefault: false,
      label,
    });
  });
}
