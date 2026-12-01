/* Class Summary sheet */

import { CLASS_SUMMARY_PAGE_TYPE, MODULE_ID } from "../../constants.js";
import { localize } from "../../i18n.js";
import { linkClassSummary } from "../../utils/auto-links.js";
import { FFXIVPageSheet, pageEditParts, richField } from "../../utils/page-sheet.js";
import { buildClassSummaryPageContext } from "./class-summary-data.js";

const TEMPLATE_PATH = `modules/${MODULE_ID}/templates/sheets/class-summary`;

class ClassSummaryPageDataModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    const fields = foundry.data.fields;
    return {
      jobUuids: new fields.ArrayField(
        new fields.StringField({ required: true, nullable: false, blank: false, trim: true }),
        { required: false, nullable: false, initial: () => [] },
      ),

      activeJobUuid: new fields.DocumentUUIDField({
        required: false,
        nullable: true,
        blank: true,
        initial: null,
      }),

      introduction: new fields.HTMLField({ required: false, nullable: false, blank: true, initial: "" }),
    };
  }

  static migrateData(source) {
    if (source.jobUuid && !source.jobUuids?.length) source.jobUuids = [source.jobUuid];
    return super.migrateData(source);
  }

  get currentJobUuid() {
    return this.jobUuids.includes(this.activeJobUuid) ? this.activeJobUuid : (this.jobUuids[0] ?? null);
  }
}

class FFXIVClassSummarySheet extends FFXIVPageSheet {
  static DEFAULT_OPTIONS = {
    classes: ["ffxiv-ttrpg-layout", "ffxiv-class-summary-page"],
    actions: {
      openEditor: FFXIVClassSummarySheet.#openEditor,
      removeJob: FFXIVClassSummarySheet.#removeJob,
    },
    position: { width: 520, height: 430 },
  };

  static VIEW_PARTS = { content: { template: `${TEMPLATE_PATH}/class-summary-sheet.hbs`, root: true } };
  static EDIT_PARTS = pageEditParts(`${TEMPLATE_PATH}/class-summary-sheet-edit.hbs`, ["standard-form"]);

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const pageContext = await buildClassSummaryPageContext(this.page, { includeSummary: this.isView });

    return {
      ...context,
      ...pageContext,
      ...(!this.isView && { introduction: await richField("system.introduction", this.page.system.introduction, this.page) }),
      jobsLabel: localize("FFXIVTTRPGLayout.ClassSummary.Jobs"),
      clickToOpenEditorLabel: localize("FFXIVTTRPGLayout.ClassSummary.ClickToOpenEditor"),
      isJournalRender: Boolean(this.parent?.options?.classes?.includes("ffxiv-journal-sheet")),
      isEditable: this.page?.isOwner ?? false,
    };
  }

  static async #openEditor(event) {
    event?.preventDefault?.();
    if (!this.page?.isOwner || !this.isView) return;

    try {
      this.options.mode = "edit";
      await this.render({ force: true });
    } catch (error) {
      console.warn("FFXIV TTRPG Layout | Could not switch Class Summary into edit mode:", error);
    }
  }

  static async #removeJob(event, target) {
    event?.preventDefault?.();
    if (!this.page?.isOwner || this.isView) return;

    const uuid = String(target?.dataset?.jobUuid ?? "").trim();
    if (!uuid) return;

    const { jobUuids, activeJobUuid } = this.page.system;
    await this.page.update({
      system: {
        jobUuids: jobUuids.filter(value => value !== uuid),
        ...(activeJobUuid === uuid && { activeJobUuid: null }),
      },
    });
  }

  async _onRender(context, options) {
    await super._onRender(context, options);

    const root = this.element;
    if (!root) return;

    linkClassSummary(root);
    root.addEventListener("dragover", this.#handleDragOver);
    root.addEventListener("dragleave", this.#handleDragLeave);
    root.addEventListener("drop", this.#handleDrop);
  }

  _onClose(options) {
    this.element?.removeEventListener("dragover", this.#handleDragOver);
    this.element?.removeEventListener("dragleave", this.#handleDragLeave);
    this.element?.removeEventListener("drop", this.#handleDrop);
    return super._onClose?.(options);
  }

  #handleDragOver = event => {
    if (!this.page?.isOwner || this.isView) return;

    const types = Array.from(event.dataTransfer?.types ?? []);
    if (!types.includes("text/plain")) return;

    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    this.element?.classList.add("ffxiv-class-summary-page--dragover");
  };

  #handleDragLeave = event => {
    if (this.isView) return;
    if (!this.element?.contains(event.relatedTarget)) {
      this.element?.classList.remove("ffxiv-class-summary-page--dragover");
    }
  };

  #handleDrop = async event => {
    if (!this.page?.isOwner || this.isView) return;

    event.preventDefault();
    event.stopPropagation();
    this.element?.classList.remove("ffxiv-class-summary-page--dragover");

    const transfer = event.dataTransfer;
    if (!transfer) return;

    const raw = transfer.getData("text/plain") || transfer.getData("application/json");
    if (!raw) return;

    let dragData;
    try {
      dragData = JSON.parse(raw);
    } catch {
      return;
    }

    if (dragData?.type !== "Item" || !dragData?.uuid) return;

    const item = await fromUuid(dragData.uuid);
    if (!item || item.documentName !== "Item" || item.type !== "job") {
      ui.notifications.warn(localize("FFXIVTTRPGLayout.ClassSummary.OnlyJobAccepted"));
      return;
    }

    const { jobUuids } = this.page.system;
    if (jobUuids.includes(item.uuid)) return;
    await this.page.update({ system: { jobUuids: [...jobUuids, item.uuid] } });
  };

}

export function registerClassSummarySheet() {
  FFXIVClassSummarySheet.register(CLASS_SUMMARY_PAGE_TYPE, ClassSummaryPageDataModel, { journalView: false });

  Hooks.on("preCreateJournalEntryPage", (page, data) => {
    if (data?.type !== CLASS_SUMMARY_PAGE_TYPE) return;
    page.updateSource({ system: { jobUuids: [], activeJobUuid: null, introduction: "" } });
  });
}
