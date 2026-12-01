/* NPC sheet */

import { MODULE_ID } from "../../constants.js";
import { buildActorEmbedData } from "../../embeds/npc-embed.js";
import { linkNpcSheet } from "../../utils/auto-links.js";
import { enrich } from "../../utils/enrich.js";
import { registerLayoutActorSheet } from "../layout-actor-sheet.js";

const TEMPLATE = `modules/${MODULE_ID}/templates/sheets/npc/npc-sheet.hbs`;
const PARTIALS = { ffxivNpcMove: `modules/${MODULE_ID}/templates/sheets/npc/parts/move.hbs` };
const SHEET_ID = `${MODULE_ID}.FFXIVNPCSheet`;
const SINGLE_WIDTH = 440;
const DOUBLE_WIDTH = 880;
const SHEET_HEIGHT = 820;
const DOUBLE_CLASS = "ffxiv-npc-sheet--double";
const DOUBLE_FLAG = "npcDouble";
const ABILITY_GROUPS = { primary_abilities: "primary_ability", secondary_abilities: "secondary_ability", instant_abilities: "instant_ability" };

function orderEntries(entries, items, type, move) {
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  return items.filter(item => byId.has(item._id)).map((item, index, list) => {
    const step = move(item, index, list);
    return { ...byId.get(item._id), system: item.system, flags: item.flags, markerPreview: item.markerPreview ?? null, move: step ? { type, ...step } : null };
  });
}

function createSheetClass(Base) {
  return class FFXIVNPCSheet extends Base {
    static DEFAULT_OPTIONS = {
      classes: ["ffxiv-npc-sheet"],
      position: { width: SINGLE_WIDTH, height: SHEET_HEIGHT },
      window: { resizable: true },
    };

    #resizeObserver = null;

    get #isDouble() {
      return this.actor.getFlag(MODULE_ID, DOUBLE_FLAG) === true;
    }

    _configureRenderParts(options) {
      const parts = super._configureRenderParts(options);
      parts.sheet.template = TEMPLATE;
      return parts;
    }

    _clampPosition(position) {
      if (Number.isFinite(position.width)) position.width = this.#isDouble ? DOUBLE_WIDTH : SINGLE_WIDTH;
      return position;
    }

    async _prepareContext(options) {
      const context = await super._prepareContext(options);
      const data = await buildActorEmbedData(this.actor);
      const groupMove = item => item.showMoveControls && { up: item.canMoveGroupUp, down: item.canMoveGroupDown };
      const listMove = (item, index, list) => ({ up: index > 0, down: index < list.length - 1 });
      context.npc = {
        ...data,
        double: this.actor.getFlag(MODULE_ID, DOUBLE_FLAG) === true,
        traits: orderEntries(data.traits, context.traits ?? [], "trait", listMove),
        abilities: Object.entries(ABILITY_GROUPS)
          .flatMap(([key, type]) => orderEntries(data.doubleAbilityItems, context[key] ?? [], type, groupMove)),
        tactics: context.actorEditMode ? "" : await enrich(this.actor.system.biography ?? "", this.actor),
      };
      return context;
    }

    async _onRender(context, options) {
      await super._onRender(context, options);
      this.element.querySelector(":scope > .window-header [data-ffxiv-npc-double]")?.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();
        if (!this.actor.isOwner) return;
        this.actor.setFlag(MODULE_ID, DOUBLE_FLAG, this.actor.getFlag(MODULE_ID, DOUBLE_FLAG) !== true);
      });
      this.element.querySelector("[data-ffxiv-npc-create-trait]")?.addEventListener("click", event => {
        event.preventDefault();
        this._createEmbeddedItem({ type: "trait", name: `New ${game.i18n.localize("FFXIV.ItemType.trait")}`, openSheet: true, preserveScroll: true });
      });
      for (const link of this.element.querySelectorAll(".sheet-tabs [data-tab]")) {
        link.addEventListener("click", () => requestAnimationFrame(() => this.#applyLayout()), { capture: true });
      }
      linkNpcSheet(this.element, this.actor);
      this.#resizeObserver?.disconnect();
      this.#resizeObserver = new ResizeObserver(() => this.#distribute());
      this.#resizeObserver.observe(this.element.querySelector(".sheet-body"));
      this.#applyLayout();
    }

    _onClose(options) {
      this.#resizeObserver?.disconnect();
      this.#resizeObserver = null;
      return super._onClose(options);
    }

    #applyLayout() {
      const double = this.#isDouble;
      this.element.classList.toggle(DOUBLE_CLASS, double);
      this.setPosition({ width: double ? DOUBLE_WIDTH : SINGLE_WIDTH });
      this.#distribute();
    }

    #distribute() {
      const list = this.element?.querySelector(".ffxiv-npc__list");
      const extension = this.element?.querySelector(".ffxiv-npc__extension");
      if (!list || !extension) return;
      list.append(...extension.children);
      if (!this.element.classList.contains(DOUBLE_CLASS)) return;

      const units = [...list.children];
      let index = 0;
      if (this.tabGroups.primary === "statblock") {
        const limit = list.parentElement.clientHeight;
        index = units.findIndex(unit => unit.offsetTop + unit.offsetHeight > limit);
        if (index < 0) return;
        if (index > 0 && units[index - 1].matches(".ffxiv-actor-embed__section-title")) index -= 1;
      }
      extension.append(...units.slice(index));
      for (const preview of extension.querySelectorAll(".ability-marker-read-preview")) this._renderAbilityMarkerPreview(preview);
    }
  };
}

export function registerNPCSheet() {
  registerLayoutActorSheet({
    type: "npc",
    id: SHEET_ID,
    label: "FFXIVTTRPGLayout.NPCSheet.Label",
    partials: PARTIALS,
    create: createSheetClass,
  });
}
