/* Adventurer sheet */

import { MODULE_ID } from "../../constants.js";
import { linkAdventurerSheet } from "../../utils/auto-links.js";
import { addItemCardTooltip } from "../../utils/item-card-tooltip.js";
import { registerLayoutActorSheet } from "../layout-actor-sheet.js";
import { buildAdventurerContext } from "./adventurer-data.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/sheets/adventurer`;
const PARTIALS = {
  ffxivAdventurerMain: `${TEMPLATE_PATH}/page-adventurer.hbs`,
  ffxivAdventurerAbilities: `${TEMPLATE_PATH}/page-abilities.hbs`,
  ffxivAdventurerCard: `${TEMPLATE_PATH}/parts/ability-card.hbs`,
  ffxivAdventurerCombo: `${TEMPLATE_PATH}/parts/combo-node.hbs`,
  ffxivAdventurerCompanions: `${TEMPLATE_PATH}/parts/companion-grid.hbs`,
  ffxivAdventurerFortune: `${TEMPLATE_PATH}/parts/fortune.hbs`,
  ffxivAdventurerTrait: `${TEMPLATE_PATH}/parts/trait-card.hbs`,
  ffxivAdventurerUses: `${TEMPLATE_PATH}/parts/uses.hbs`,
  ffxivAdventurerTitle: `${TEMPLATE_PATH}/parts/page-title.hbs`,
  ffxivAdventurerProfile: `${TEMPLATE_PATH}/page-profile.hbs`,
  ffxivAdventurerEffects: `${TEMPLATE_PATH}/page-effects.hbs`,
  ffxivAdventurerField: `${TEMPLATE_PATH}/parts/field.hbs`,
};

const SHEET_ID = `${MODULE_ID}.FFXIVAdventurerSheet`;
const SHEET_WIDTH = 675;
const SHEET_HEIGHT = 775;
const SHEET_MAX_HEIGHT = 870;
const RENDERED_TABS = new Set(["attributes", "roleplay", "items", "companions", "effects"]);
const SORT_TYPE = "application/x-ffxiv-card-sort";

function createSheetClass(Base) {
  return class FFXIVAdventurerSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["ffxiv-adventurer-sheet"],
      position: { width: SHEET_WIDTH, height: SHEET_HEIGHT },
      window: { resizable: true },
    };

    ffxivTabs = { page: "adventurer", abilities: "primary", inventory: "items" };

    _configureRenderParts(options) {
      const parts = super._configureRenderParts(options);
      parts.sheet.template = `${TEMPLATE_PATH}/adventurer-sheet.hbs`;
      return parts;
    }

    _clampPosition(position) {
      if (Number.isFinite(position.width)) position.width = SHEET_WIDTH;
      if (Number.isFinite(position.height)) position.height = Math.min(position.height, SHEET_MAX_HEIGHT);
      return position;
    }

    _getSheetClasses() {
      return [...super._getSheetClasses(), "paper_theme"];
    }

    _getHotbarSources() {
      return [
        ...super._getHotbarSources(),
        [".ffxiv-adventurer__pets img[data-ffxiv-item-uuid]", img => fromUuidSync(img.dataset.ffxivItemUuid)],
      ];
    }

    _getRenderedActorTabs() {
      return new Set(RENDERED_TABS);
    }

    _isActorLockAllowedField(name) {
      return super._isActorLockAllowedField(name) || name === "system.mana.value";
    }

    _refreshAbilitiesPanel() {
      return this.render();
    }

    _refreshCompanionsPanel() {
      return this.render();
    }

    _refreshRoleplayPanel() {
      return this.render();
    }

    _refreshEffectsPanel() {
      return this.render();
    }

    async _onDrop(event) {
      const data = foundry.applications.ux.TextEditor.implementation.getDragEventData(event);
      const item = data?.type === "Item" && data.uuid ? await fromUuid(data.uuid) : null;
      const handled = this._isCompanionItemDrop(item) ? !this._isActorEditMode() : item?.type === "augment";
      if (handled && item.parent?.id !== this.actor.id) {
        event.preventDefault();
        event.stopPropagation();
        return this._equipDroppedCompanion(item);
      }
      return super._onDrop(event);
    }

    async _prepareContext(options) {
      const context = await super._prepareContext({ ...options, ffxivSkipEnrichment: false });
      if (!options?.ffxivRenderTabs) context.adventurer = await buildAdventurerContext(this.actor, context);
      return context;
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      this.#activateTabs();
      this.#activateTitleDelete();
      this.#activateItemTooltips();
      this.#activateSteppers();
      this.#activatePetAbilities();
      this.#activateCardSorting();
      linkAdventurerSheet(this.element, this.actor);
    }

    #activateTabs() {
      for (const button of this.element.querySelectorAll("button[data-ffxiv-tab]")) {
        button.addEventListener("click", event => {
          event.preventDefault();
          this.ffxivTabs[button.dataset.ffxivGroup] = button.dataset.ffxivTab;
          this.#showTabs();
        });
      }
      this.#showTabs();
    }

    #showTabs() {
      for (const [group, current] of Object.entries(this.ffxivTabs)) {
        const panels = [...this.element.querySelectorAll(`[data-ffxiv-group="${group}"][data-ffxiv-panel]`)];
        if (!panels.length) continue;
        const active = panels.some(panel => panel.dataset.ffxivPanel === current) ? current : panels[0].dataset.ffxivPanel;
        this.ffxivTabs[group] = active;
        for (const element of this.element.querySelectorAll(`[data-ffxiv-group="${group}"]`)) {
          const isActive = (element.dataset.ffxivTab ?? element.dataset.ffxivPanel) === active;
          element.classList.toggle("is-active", isActive);
          if (!element.dataset.ffxivPanel) continue;
          element.hidden = !isActive;
          for (const input of element.querySelectorAll("[data-ffxiv-shared]")) input.disabled = !isActive;
        }
      }
    }

    #activateSteppers() {
      for (const button of this.element.querySelectorAll(".ffxiv-adventurer__step[data-ffxiv-field]")) {
        button.addEventListener("click", event => {
          event.preventDefault();
          const { ffxivField: field, ffxivStep: step, ffxivMax: max } = button.dataset;
          const current = Number(foundry.utils.getProperty(this.actor, field)) || 0;
          const limit = Number(max);
          let value = Math.max(0, current + Number(step));
          if (Number.isFinite(limit) && max !== "") value = Math.min(value, limit);
          if (value !== current) this.actor.update({ [field]: value });
        });
      }
    }

    #activateCardSorting() {
      if (!this._isActorEditMode()) return;
      for (const grid of this.element.querySelectorAll(".ffxiv-adventurer__cards[data-ffxiv-sort-tab]")) {
        const tab = grid.dataset.ffxivSortTab;
        const columns = [...grid.querySelectorAll(":scope > .ffxiv-adventurer__column")];
        const marker = document.createElement("div");
        marker.className = "ffxiv-adventurer__drop-marker";
        let dragged = null;

        for (const unit of grid.querySelectorAll(":scope > .ffxiv-adventurer__column > [data-ffxiv-sort-id]")) {
          unit.draggable = true;
          unit.addEventListener("dragstart", event => {
            if (event.target !== unit) return;
            event.stopPropagation();
            dragged = unit;
            event.dataTransfer.effectAllowed = "move";
            event.dataTransfer.setData(SORT_TYPE, tab);
            requestAnimationFrame(() => unit.classList.add("is-dragging"));
          });
          unit.addEventListener("dragend", () => {
            unit.classList.remove("is-dragging");
            marker.remove();
            dragged = null;
          });
        }

        for (const column of columns) {
          column.addEventListener("dragover", event => {
            if (!dragged) return;
            event.preventDefault();
            event.stopPropagation();
            event.dataTransfer.dropEffect = "move";
            const units = [...column.querySelectorAll(":scope > [data-ffxiv-sort-id]")].filter(unit => unit !== dragged);
            const next = units.find(unit => {
              const box = unit.getBoundingClientRect();
              return event.clientY < box.top + box.height / 2;
            });
            column.insertBefore(marker, next ?? null);
          });
          column.addEventListener("drop", event => {
            if (!dragged) return;
            event.preventDefault();
            event.stopPropagation();
            column.insertBefore(dragged, marker.parentElement === column ? marker : null);
            marker.remove();
            dragged = null;
            const order = columns.map(col => [...col.querySelectorAll(":scope > [data-ffxiv-sort-id]")].map(unit => unit.dataset.ffxivSortId));
            this.actor.update({ [`flags.${MODULE_ID}.adventurerColumns.${tab}`]: order });
          });
        }
      }
    }

    #activatePetAbilities() {
      for (const icon of this.element.querySelectorAll(".ffxiv-adventurer__pets img[data-ffxiv-item-uuid]")) {
        icon.addEventListener("click", async event => {
          event.preventDefault();
          event.stopPropagation();
          const item = await fromUuid(icon.dataset.ffxivItemUuid);
          if (!item) return;
          if (this._isActorEditMode()) item.sheet.render({ force: true });
          else item.roll(event);
        });
      }
    }

    #activateItemTooltips() {
      for (const slot of this.element.querySelectorAll("[data-ffxiv-tooltip][data-item-id]")) {
        addItemCardTooltip(slot, this.actor.items.get(slot.dataset.itemId)?.uuid);
      }
    }

    #activateTitleDelete() {
      for (const button of this.element.querySelectorAll(".ffxiv-adventurer__title-delete[data-item-id]")) {
        button.addEventListener("click", event => this._onDeleteTitle(event));
      }
    }
  };
}

export function registerAdventurerSheet() {
  registerLayoutActorSheet({
    type: "character",
    id: SHEET_ID,
    label: "FFXIVTTRPGLayout.AdventurerSheet.Label",
    partials: PARTIALS,
    create: createSheetClass,
  });
}
