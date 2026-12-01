/* NPC Embed */

import { localize } from "../i18n.js";
import { buildAbilityCardData } from "../sheets/class-summary/class-summary-data.js";
import { embedPattern, enrichEmbed, normalizePosition, pickPosition } from "../utils/enricher-options.js";
import { enrich } from "../utils/enrich.js";
import { renderElement } from "../utils/render.js";
import { numberOr, text } from "../utils/values.js";
import { defensePattern, defenseTerms } from "../utils/defense-terms.js";
import { activateDoubleBalance } from "./npc-embed-balance.js";
import { abilityCheck, ATTRIBUTES, CHECK_ABBREVIATIONS } from "../utils/ability-data.js";

const TEMPLATE = "modules/ffxiv-ttrpg-layout/templates/embeds/npc-embed.hbs";
const TACTICS_TEMPLATE = "modules/ffxiv-ttrpg-layout/templates/embeds/npc-tactics.hbs";

const MARKER_BOX = "[data-ffxiv-marker-uuid]";

const NPC_SIZE_GRIDS = { small: "1x1", medium: "1x1", large: "2x2", huge: "3x3", colossal: "4x4" };

/* -------------------------------------------- */
/*  Small formatters                            */
/* -------------------------------------------- */

function getNpcSizeGrid(sizeValue, actor) {
  const size = text(sizeValue).toLowerCase();
  if (NPC_SIZE_GRIDS[size]) return NPC_SIZE_GRIDS[size];

  const { width, height } = actor?.prototypeToken ?? {};
  return Number.isFinite(width) && Number.isFinite(height) ? `${width}x${height}` : "";
}

function formatAbilityCheck(value) {
  const check = abilityCheck(value);
  return CHECK_ABBREVIATIONS[check] ?? (check ? localize(check) : "");
}

function formatCrValue(value) {
  const crText = text(value);
  if (!crText) return null;

  const terms = defenseTerms();
  return crText
    .split(defensePattern({ capture: true }))
    .filter(Boolean)
    .map(part => ({ text: part, highlight: terms.includes(part) }));
}

function getActorAbilityGroup(item) {
  switch (item?.type) {
    case "primary_ability": return "primary";
    case "secondary_ability": return "secondary";
    case "instant_ability": return "instant";
    case "ability": break;
    default: return null;
  }

  const tags = Array.isArray(item.system?.tags) ? item.system.tags : [];
  if (tags.includes("FFXIV.Tags.Primary")) return "primary";
  if (tags.includes("FFXIV.Tags.Secondary")) return "secondary";
  if (tags.includes("FFXIV.Tags.Instant")) return "instant";
  return null;
}

/* -------------------------------------------- */
/*  Ability detail lines                        */
/* -------------------------------------------- */

const detailPart = (label, value, extra = {}) => ({ label, value, rich: false, separator: false, ...extra });

async function appendRichTextLine(lines, label, content, relativeTo = null, depth = 0) {
  const html = text(content);
  if (!html) return;

  const enriched = await enrich(html, relativeTo, { depth });

  const wrapper = document.createElement("div");
  wrapper.innerHTML = String(enriched ?? "");

  const parts = [];
  for (const node of wrapper.childNodes) {
    if (node.nodeType === Node.ELEMENT_NODE && ["P", "DIV"].includes(node.tagName)) {
      const inner = node.innerHTML.trim();
      if (inner) parts.push(inner);
    } else if (node.nodeType === Node.TEXT_NODE) {
      const value = node.textContent?.trim();
      if (value) parts.push(value);
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      parts.push(node.outerHTML);
    }
  }

  const inlineValue = parts.join("<br>");
  if (inlineValue) lines.push({ parts: [detailPart(label, inlineValue, { rich: true })] });
}

async function buildAbilityDetailData(item, { checkModifier = "", depth = 0 } = {}) {
  const system = item?.system ?? {};
  const lines = [];

  const addLine = (label, value) => {
    const content = text(value);
    if (content) lines.push({ parts: [detailPart(label, content)] });
  };

  const addPairLine = (first, second) => {
    const parts = [first, second].filter(part => part.value);
    parts.forEach((part, index) => { part.separator = index > 0; });
    if (parts.length) lines.push({ parts });
  };

  const target = text(system.target);
  const range = text(system.range);
  addPairLine(
    detailPart(localize("FFXIV.Abilities.Target"), target),
    detailPart(localize("FFXIV.Abilities.Range"), range),
  );

  const check = text(formatAbilityCheck(system.check));
  const challenge = text(system.challenge);
  addPairLine(
    detailPart(localize("FFXIV.Abilities.Check"), check, {
      valueClass: "ffxiv-actor-embed__ability-value--blue-dark",
      checkModifier,
    }),
    detailPart(localize("FFXIV.Abilities.Challenge"), challenge, { crValue: formatCrValue(challenge) }),
  );

  addLine(localize("FFXIV.Abilities.Origin"), system.origin);
  addLine(localize("FFXIV.Abilities.MarkerArea"), system.marker_area);
  addLine(localize("FFXIV.Abilities.MarkerTrigger"), system.marker_trigger);
  addLine(localize("FFXIV.Abilities.MarkerRemoval"), system.marker_removal);
  await appendRichTextLine(lines, localize("FFXIV.Abilities.MarkerEffect"), system.marker_effect, item, depth);
  await appendRichTextLine(lines, localize("FFXIV.Abilities.BaseEffect"), system.base_effect, item, depth);
  await appendRichTextLine(lines, localize("FFXIV.Abilities.DirectHit"), system.direct_hit, item, depth);
  await appendRichTextLine(lines, localize("FFXIV.Abilities.Limitations"), system.limitations, item, depth);

  addLine(localize("FFXIV.Abilities.StatusEffect"), system.status_effect);

  return lines;
}

/* -------------------------------------------- */
/*  Marker previews                             */
/* -------------------------------------------- */

function markersOf(item) {
  const { markers, marker } = item?.system ?? {};
  return Array.isArray(markers) && markers.length ? markers : marker ? [marker] : [];
}

function drawMarker(box, step = 0) {
  const markers = markersOf(fromUuidSync(box.dataset.ffxivMarkerUuid));
  const preview = box.querySelector(".ability-marker-read-preview");
  if (!markers.length || !preview) return;
  const index = (Number(preview.dataset.index) + step + markers.length) % markers.length;
  preview.dataset.index = String(index);
  preview.querySelector(".ability-marker-number").textContent = String(index + 1);
  try {
    game.ffxivttrpg?.renderMarkerPreview(preview.querySelector("canvas"), markers[index], true);
  } catch (error) {
    console.warn("FFXIV TTRPG Layout | Unable to draw marker preview", error);
  }
}

export function renderNpcEmbeds(element, { signal }) {
  const scope = element.firstElementChild ? element : element.closest("p")?.nextElementSibling;
  if (!scope) return;
  for (const box of scope.querySelectorAll(MARKER_BOX)) drawMarker(box);
  for (const root of scope.querySelectorAll(".ffxiv-actor-embed--double")) activateDoubleBalance(root, signal);
  scope.addEventListener("click", event => {
    const button = event.target.closest(".ability-marker-cycle");
    const box = button?.closest(MARKER_BOX);
    if (!box) return;
    event.preventDefault();
    event.stopPropagation();
    drawMarker(box, Number(button.dataset.direction));
  }, { signal });
}

/* -------------------------------------------- */
/*  Embed data                                  */
/* -------------------------------------------- */

export async function buildActorEmbedData(actor, { double = false, depth = 0 } = {}) {
  const system = actor.system ?? {};
  const primary = system.primary_attributes ?? {};
  const secondary = system.secondary_attributes ?? {};
  const size = text(system.size);
  const specie = text(system.specie);
  const sizeGrid = getNpcSizeGrid(system.size, actor);

  const traits = [];
  const sourceGroups = { primary: [], secondary: [], instant: [] };

  for (const item of Array.from(actor.items ?? [])) {
    if (item?.type === "trait") {
      const description = text(item.system?.description);
      traits.push({ id: item.id, name: item.name ?? "", descriptionHtml: description ? await enrich(description, item, { depth }) : "" });
      continue;
    }
    if (item?.type === "limit_break") continue;

    const group = getActorAbilityGroup(item);
    if (group) sourceGroups[group].push(item);
  }

  const abilityGroups = [];
  const doubleAbilityItems = [];

  for (const [key, sourceItems] of Object.entries(sourceGroups)) {
    const items = [];
    for (const [index, item] of sourceItems.entries()) {
      const card = await buildAbilityCardData(item, actor, { depth });
      if (!card) continue;

      const markerCount = markersOf(item).length;
      const itemData = {
        ...card,
        id: item.id,
        markerPreview: markerCount ? { index: 0, number: 1, multiple: markerCount > 1 } : null,
        typeLabel: card.typeLabel ?? "",
        abilityDetail: await buildAbilityDetailData(item, { checkModifier: card.checkModifier, depth }),
        index,
        groupKey: key,
        doubleOrder: doubleAbilityItems.length,
      };
      items.push(itemData);
      doubleAbilityItems.push({ ...itemData });
    }
    abilityGroups.push({ key, items });
  }

  const data = {
    uuid: actor.uuid,
    actorType: actor.type,
    name: actor.name ?? "",
    threatRank: system.threat_rank ? localize(`FFXIV.ThreatRanks.${system.threat_rank}`) : "",
    eliteFoe: system.elite_foe === true,
    sizeText: size ? `${localize("FFXIV.CharacterSheet.Size")}: ${size}${sizeGrid ? ` (${sizeGrid})` : ""}` : "",
    specieText: specie ? ` - ${specie}` : "",
    vigilance: numberOr(secondary.vigilance?.value, 0),
    leftProperties: [
      { label: localize("FFXIV.Attributes.Defense"), value: numberOr(secondary.defense?.value, 0) },
      { label: localize("FFXIV.Health.max"), value: numberOr(system.health?.max, 0) },
    ],
    rightProperties: [
      { label: localize("FFXIV.Attributes.MagicDefense"), value: numberOr(secondary.magic_defense?.value, 0) },
      {
        label: localize("FFXIV.Attributes.Speed"),
        value: `${numberOr(secondary.speed?.value, 0)} ${text(secondary.speed?.unit) || localize("FFXIVTTRPGLayout.NPC.Squares")}`
          + (system.speed_type ? ` (${localize(`FFXIV.SpeedTypes.${system.speed_type}`)})` : ""),
      },
    ],
    primaryStats: ATTRIBUTES.map(([label, key]) => {
      const value = numberOr(primary[key]?.value, 0);
      return { key, label, value: value >= 0 ? `+${value}` : `${value}` };
    }),
    traits,
    abilityGroups,
    doubleAbilityItems,
    doublePrimaryAbilities: doubleAbilityItems.slice(0, 2),
    doubleExtendedAbilities: doubleAbilityItems.slice(2),
    hasAbilities: abilityGroups.some(group => group.items.length > 0),
    isDouble: double,
  };

  return data;
}

export async function createActorEmbed(uuid, { label, position, double = false, depth = 1 } = {}) {
  if (typeof uuid !== "string" || !uuid.trim()) return null;

  const actor = await fromUuid(uuid.trim());
  if (actor?.documentName !== "Actor" || actor.type !== "npc") return null;

  const data = await buildActorEmbedData(actor, { double, depth });
  const root = await renderElement(TEMPLATE, data);
  if (!root) return null;

  if (label) root.dataset.label = label;
  root.classList.add(double ? "ffxiv-actor-embed--double" : `ffxiv-actor-embed--float-${normalizePosition(position)}`);

  return root;
}

async function createActorTactics(uuid, { position, depth = 1 } = {}) {
  const actor = await fromUuid(String(uuid ?? "").trim());
  if (actor?.documentName !== "Actor" || actor.type !== "npc") return null;
  const tactics = text(actor.system?.biography);
  if (!tactics) return null;
  return renderElement(TACTICS_TEMPLATE, {
    uuid: actor.uuid,
    position: normalizePosition(position),
    tactics: await enrich(tactics, actor, { depth }),
  });
}

export function createNpcEmbed(uuid, { label, options = [], depth = 1 } = {}) {
  const lowered = options.map(option => option.toLowerCase());
  if (lowered.includes("tactics")) return createActorTactics(uuid, { position: pickPosition(options), depth });
  const double = lowered.includes("double");
  return createActorEmbed(uuid, { label, position: double ? "center" : pickPosition(options), double, depth });
}

export function registerNPCEmbed() {
  CONFIG.TextEditor.enrichers.push({
    id: "ffxiv-actor-embed",
    pattern: embedPattern("FFXIVActor"),
    onRender: renderNpcEmbeds,
    replaceParent: true,
    enricher: (match, enrichOptions) => enrichEmbed(match, enrichOptions, ({ uuid, label, options, depth }) =>
      createNpcEmbed(uuid, { label, options, depth })),
  });
}
