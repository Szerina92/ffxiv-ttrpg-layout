/* Babele interface */

import { CHALLENGE_PAGE_TYPE, CLASS_SUMMARY_PAGE_TYPE, MODULE_ID, QUEST_PAGE_TYPE, SCENARIO_PAGE_TYPE } from "./constants.js";

Hooks.once("babele.init", babele => {
  babele.registerMapping({
    JournalEntryPage: {
      tocLabel: `flags.${MODULE_ID}.toc.label`,
      _variants: [
        { _when: { path: "type", equals: CLASS_SUMMARY_PAGE_TYPE }, introduction: "system.introduction" },
        {
          _when: { path: "type", equals: SCENARIO_PAGE_TYPE },
          hooks: "system.hooks",
          obstacles: "system.obstacles",
          solutions: "system.solutions",
          dilemmas: "system.dilemmas",
          causes: "system.causes",
          outcomes: "system.outcomes",
        },
        { _when: { path: "type", equals: CHALLENGE_PAGE_TYPE }, goal: "system.goal", objective: "system.objective" },
        { _when: { path: "type", equals: QUEST_PAGE_TYPE }, description: "system.description", objectives: "system.objectives" },
      ],
    },
  });
});
