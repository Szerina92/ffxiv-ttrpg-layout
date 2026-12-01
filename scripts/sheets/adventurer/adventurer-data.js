/* Adventurer sheet data */

import { MODULE_ID } from "../../constants.js";
import { localize } from "../../i18n.js";
import { buildAbilityCardData, buildPetCardData, buildTraitCardData } from "../class-summary/class-summary-data.js";

const ROLES = new Set(["tank", "healer", "dps"]);
const MOUNT_TAG = "FFXIV.Tags.Mount";
const INVENTORY_SLOTS = 27;
const GRID_COLUMNS = 10;
const GRID_ROWS = 3;
const FORTUNE_CELLS = 3;

const PRIMARY_ATTRIBUTES = [
  ["strength", "str", "FFXIV.Attributes.Strength.abbrv"],
  ["dexterity", "dex", "FFXIV.Attributes.Dexterity.abbrv"],
  ["vitality", "vit", "FFXIV.Attributes.Vitality.abbrv"],
  ["intelligence", "int", "FFXIV.Attributes.Intelligence.abbrv"],
  ["mind", "mnd", "FFXIV.Attributes.Mind.abbrv"],
];

const SECONDARY_ATTRIBUTES = [
  ["def", "FFXIV.Attributes.Defense"],
  ["mdef", "FFXIV.Attributes.MagicDefense"],
  ["vigilance", "FFXIV.Attributes.Vigilance"],
];

const ABILITY_TABS = [
  { key: "primary", list: "primary_abilities", label: "FFXIV.Tags.Primary" },
  { key: "secondary", list: "secondary_abilities", label: "FFXIV.Tags.Secondary" },
  { key: "instant", list: "instant_abilities", label: "FFXIV.Tags.Instant" },
];

const JOB_TABS = [
  { key: "songs", tag: "FFXIV.Tags.Song", label: "FFXIVTTRPGLayout.AdventurerSheet.Songs" },
  { key: "ninjutsu", tag: "FFXIV.Tags.Ninjutsu", label: "FFXIV.Tags.Ninjutsu" },
  { key: "techniques", tag: "FFXIV.Tags.Technique", label: "FFXIVTTRPGLayout.AdventurerSheet.Techniques" },
];

const PAGES = {
  adventurer: "FFXIVTTRPGLayout.AdventurerSheet.Adventurer",
  abilities: "FFXIV.Abilities.Abilities",
  profile: "FFXIV.CharacterSheet.Profile",
  effects: "FFXIV.CharacterSheet.Effects",
};

const PROFILE_FIELDS = ["origin", "motive", "bond"];
const EFFECT_GROUPS = ["temporary", "passive", "inactive"];
const APPEARANCE_FIELDS = ["race", "size", "age", "gender", "weight", "hair", "eyes", "skin"];
const ADVENTURING_RANKS = [
  "miner", "botanist", "fisher", "carpenter", "blacksmith", "armorer",
  "goldsmith", "leatherworker", "weaver", "alchemist", "culinarian",
];

const signed = value => {
  const number = Number(value) || 0;
  return `${number < 0 ? "-" : "+"}${Math.abs(number)}`;
};

const hasTag = (item, tag) => Array.isArray(item?.system?.tags) && item.system.tags.includes(tag);
const jobTabOf = item => JOB_TABS.find(tab => hasTag(item, tab.tag));
const isMount = item => item.system?.minion_type === MOUNT_TAG || hasTag(item, MOUNT_TAG);

const MANY_USES = 4;

function buildTraitTags(system) {
  const tags = ["FFXIV.ItemType.trait", ...Handlebars.helpers.traitCardTags(system)].map(tag => localize(tag));
  return [...new Set(tags)].join(", ");
}

async function buildCard(actor, itemData) {
  const item = actor.items.get(itemData._id);
  if (!item) return null;
  const isTrait = item.type === "trait";
  const card = isTrait ? await buildTraitCardData(item) : await buildAbilityCardData(item, actor);
  return {
    item: itemData,
    card: card ?? { name: item.name, img: item.img },
    isTrait,
    traitTags: isTrait ? buildTraitTags(itemData.system) : "",
    manyUses: Number(itemData.system?.job_resources_max ?? 0) >= MANY_USES,
  };
}

const buildCards = (actor, items) => Promise.all(items.map(item => buildCard(actor, item)))
  .then(cards => cards.filter(Boolean));

function nestCombos(cards) {
  const byKey = new Map();
  for (const entry of cards) {
    for (const key of entry.card.contentKeys ?? []) if (!byKey.has(key)) byKey.set(key, entry);
  }

  const children = new Map();
  const nested = new Set();
  for (const entry of cards) {
    const parent = (entry.card.comboKeys ?? []).map(key => byKey.get(key)).find(Boolean);
    if (!parent || parent === entry) continue;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(entry);
    nested.add(entry);
  }

  const placed = new Set();
  const attach = entry => {
    placed.add(entry);
    const kids = (children.get(entry) ?? []).filter(kid => !placed.has(kid)).map(attach);
    return { ...entry, comboChildren: kids, comboNames: kids.map(kid => kid.card.name) };
  };

  const roots = cards.filter(entry => !nested.has(entry)).map(attach);
  for (const entry of cards) if (!placed.has(entry)) roots.push(attach(entry));
  return roots;
}

const buildComboCards = (actor, items) => buildCards(actor, items).then(nestCombos);

function buildHeader(context) {
  const { job, system } = context;
  const role = job ? String(job.system?.role ?? system.class?.role ?? "") : "";
  const roleKey = ROLES.has(role) ? role : "none";
  return {
    role: roleKey,
    roleLabel: roleKey === "none" ? "" : localize(CONFIG.FFXIV.roles?.[roleKey]?.label ?? roleKey),
    jobName: String(job?.system?.job_name || job?.name || system.class?.name || "").replace(/\s*\(LV\s*\d+\)\s*$/i, ""),
    jobIcon: job?.img ?? system.class?.customIcon ?? "",
    level: job?.system?.level ?? system.experience?.level?.value ?? "",
    race: system.appearance?.race ?? "",
  };
}

function buildAttributes(context) {
  const rollData = context.rollData ?? {};
  const speed = context.system.secondary_attributes?.speed ?? {};
  return {
    primary: PRIMARY_ATTRIBUTES.map(([attribute, key, label]) => ({ attribute, label: localize(label), value: signed(rollData[key]) })),
    secondary: SECONDARY_ATTRIBUTES.map(([key, label]) => ({ label: localize(label), value: Number(rollData[key]) || 0 })),
    speed: speed.value ?? 0,
    speedUnit: speed.unit || "squares",
  };
}

const weightOf = entry => 1 + (entry.comboChildren ?? []).reduce((sum, child) => sum + weightOf(child), 0);

function arrangeColumns(entries, saved) {
  const columns = [[], []];
  const weights = [0, 0];
  const byId = new Map(entries.map(entry => [entry.item._id, entry]));
  const placed = new Set();
  const place = (entry, index) => {
    columns[index].push(entry);
    weights[index] += weightOf(entry);
    placed.add(entry.item._id);
  };

  (Array.isArray(saved) ? saved : []).slice(0, 2).forEach((ids, index) => {
    for (const id of Array.isArray(ids) ? ids : []) {
      const entry = byId.get(id);
      if (entry && !placed.has(id)) place(entry, index);
    }
  });
  for (const entry of entries) {
    if (!placed.has(entry.item._id)) place(entry, weights[0] <= weights[1] ? 0 : 1);
  }
  return columns;
}

function withColumns(actor, tab) {
  const saved = actor.getFlag(MODULE_ID, "adventurerColumns")?.[tab.key];
  return { ...tab, columns: arrangeColumns(tab.cards, saved) };
}

async function buildAbilityTabs(actor, context) {
  const fight = [...context.primary_abilities, ...context.secondary_abilities, ...context.instant_abilities];
  const tabs = await Promise.all(ABILITY_TABS.map(async tab => ({
    ...tab,
    label: localize(tab.label),
    cards: await buildComboCards(actor, context[tab.list].filter(item => !jobTabOf(item))),
  })));

  if (context.traits.length) {
    tabs.push({
      key: "traits",
      label: localize("FFXIV.Abilities.TraitsShort"),
      cards: await buildCards(actor, context.traits),
    });
  }

  for (const tab of JOB_TABS) {
    const items = fight.filter(item => jobTabOf(item) === tab);
    if (items.length) tabs.push({ ...tab, label: localize(tab.label), cards: await buildComboCards(actor, items) });
  }

  const actors = (context.pets ?? []).map(pet => game.actors.get(pet._id)).filter(Boolean);
  const pets = (await Promise.all(actors.map(async pet => {
    const card = await buildPetCardData(pet);
    return card ? { ...card, id: pet.id } : null;
  }))).filter(Boolean);
  if (pets.length) {
    tabs.push({
      key: "pets",
      label: localize("FFXIV.CharacterSheet.Pets"),
      pets,
    });
  }
  return tabs.map(tab => (tab.cards ? withColumns(actor, tab) : tab));
}

const capitalize = key => key.charAt(0).toUpperCase() + key.slice(1);

function buildField(system, path, label, number = false) {
  return { name: `system.${path}`, label: localize(label), value: foundry.utils.getProperty(system, path) ?? "", number };
}

function buildProfile(context) {
  const { system } = context;
  const titles = context.items
    .filter(item => item.type === "title")
    .map(item => ({
      id: item._id,
      name: item.name,
      active: item.name === system.activeTitle,
      source: item.system?.source ?? "",
      description: item.enriched?.description ?? item.system?.description ?? "",
    }));
  return {
    fields: PROFILE_FIELDS.map(key => ({ ...buildField(system, key, `FFXIV.CharacterSheet.${capitalize(key)}`), wide: key === "bond" })),
    appearance: APPEARANCE_FIELDS.map(key => buildField(system, `appearance.${key}`, `FFXIV.CharacterSheet.${capitalize(key)}`)),
    ranks: ADVENTURING_RANKS.map(key => buildField(system, `adventuring_rank.${key}`, `FFXIV.Disciples.${capitalize(key)}`, true)),
    traitHeading: `${localize("FFXIV.CharacterSheet.ProfileTrait")} & ${localize("FFXIV.CharacterSheet.Titles")}`,
    titles,
    activeTitle: titles.find(title => title.active) ?? null,
  };
}

function buildCompanionSlots(items) {
  const rows = Math.max(GRID_ROWS, Math.ceil((items.length + FORTUNE_CELLS) / GRID_COLUMNS));
  const count = rows * GRID_COLUMNS - FORTUNE_CELLS;
  return Array.from({ length: count }, (_, index) => items[index] ?? null);
}

export async function buildAdventurerContext(actor, context) {
  const minions = context.items.filter(item => item.type === "minion");
  return {
    pages: Object.entries(PAGES).map(([key, label]) => ({ key, label: localize(label) })),
    header: buildHeader(context),
    attributes: buildAttributes(context),
    inventorySlots: INVENTORY_SLOTS,
    minions: buildCompanionSlots(minions.filter(item => !isMount(item))),
    mounts: buildCompanionSlots(minions.filter(isMount)),
    augments: buildCompanionSlots(context.items.filter(item => item.type === "augment")),
    limitBreaks: await buildCards(actor, context.limit_break),
    abilityTabs: await buildAbilityTabs(actor, context),
    profile: buildProfile(context),
    effectGroups: EFFECT_GROUPS.map(key => context.effects?.[key]).filter(group => group?.effects?.length),
    options: [
      { ...buildField(context.system, "criticalRange", "FFXIV.CharacterSheet.CriticalRange", true), placeholder: "20" },
    ],
  };
}
