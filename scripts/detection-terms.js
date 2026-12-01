/* Detection terms */

import { MODULE_ID } from "./constants.js";

const TERMS_PATH = `modules/${MODULE_ID}/data/detection-terms.json`;

let terms = [];

export const getDetectionTerms = () => terms;

export async function loadDetectionTerms() {
  try {
    const rows = await foundry.utils.fetchJsonWithTimeout(foundry.utils.getRoute(TERMS_PATH));
    terms = (Array.isArray(rows) ? rows : [])
      .map(row => ({ term: String(row?.term ?? "").trim(), target: String(row?.target ?? "").trim(), priority: row?.priority === true }))
      .filter(row => row.term && row.target);
  } catch (error) {
    console.warn("FFXIV TTRPG Layout | Unable to load detection terms", error);
  }
}
