/* Extended Challenge sheet */

import { CHALLENGE_PAGE_TYPE, MODULE_ID } from "../../constants.js";
import { FFXIVPageSheet, pageEditParts, richField } from "../../utils/page-sheet.js";

const count = () => new foundry.data.fields.NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null });

class ChallengePageDataModel extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["FFXIVTTRPGLayout.Challenge"];

  static defineSchema() {
    const { ArrayField, BooleanField, HTMLField, SchemaField, StringField } = foundry.data.fields;
    return {
      goal: new StringField({ required: false, blank: true, initial: "" }),
      deadline: new BooleanField({ initial: false }),
      deadlineRound: count(),
      outcomeByRounds: new BooleanField({ initial: false }),
      objective: new HTMLField({ required: false, blank: true, initial: "" }),
      advantageDice: count(),
      steps: new ArrayField(new SchemaField({
        task: new StringField({ required: false, blank: true, initial: "" }),
        description: new HTMLField({ required: false, blank: true, initial: "" }),
        actions: new StringField({ required: false, blank: true, initial: "" }),
        successesRequired: count(),
        successes: count(),
        failures: count(),
        rounds: count(),
      }), { initial: () => [{}] }),
    };
  }
}

async function buildChallengeContext(page) {
  const system = page?.system ?? {};
  const steps = await Promise.all((system.steps ?? []).map(async (step, index) => ({
    ...step,
    index,
    position: index + 1,
    path: `system.steps.${index}`,
    description: await richField(`system.steps.${index}.description`, step.description, page),
  })));
  const systemFields = page?.system?.schema?.fields ?? {};
  return {
    systemFields,
    stepFields: systemFields.steps?.element?.fields ?? {},
    pageUuid: page?.uuid ?? "",
    canEdit: Boolean(page?.isOwner),
    challenge: system,
    objective: await richField("system.objective", system.objective, page),
    steps,
    totalRounds: steps.reduce((sum, step) => sum + (Number(step.rounds) || 0), 0),
  };
}

class FFXIVChallengeSheet extends FFXIVPageSheet {
  static DEFAULT_OPTIONS = {
    classes: ["ffxiv-ttrpg-layout", "ffxiv-challenge-page"],
    actions: { addStep: FFXIVChallengeSheet.#addStep, removeStep: FFXIVChallengeSheet.#removeStep },
  };

  static VIEW_PARTS = { content: { template: `modules/${MODULE_ID}/templates/sheets/challenge/challenge.hbs`, root: true } };
  static EDIT_PARTS = pageEditParts(`modules/${MODULE_ID}/templates/sheets/challenge/challenge-edit.hbs`, ["standard-form"]);
  static buildContext = buildChallengeContext;

  #steps() {
    return foundry.utils.deepClone(this.page._source.system.steps ?? []);
  }

  static #addStep() {
    return this.page.update({ "system.steps": [...this.#steps(), {}] });
  }

  static #removeStep(event, target) {
    const steps = this.#steps();
    steps.splice(Number(target.dataset.index), 1);
    return this.page.update({ "system.steps": steps });
  }
}

export function registerChallengeSheet() {
  FFXIVChallengeSheet.register(CHALLENGE_PAGE_TYPE, ChallengePageDataModel);
}
