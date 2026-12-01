/* Settings */

import { MODULE_ID } from "./constants.js";

const SETTINGS = Object.freeze({
  pagePointer: "pagePointer",
  pageChangeSound: "experimentalPageChangeSound",
  pageChangeSoundVolume: "experimentalPageChangeSoundVolume",
  paperTheme: "paperTheme",
  paperChatCards: "paperChatCards",
});

const getSetting = key => game.settings.get(MODULE_ID, key);

export const isPagePointerEnabled = () => getSetting(SETTINGS.pagePointer) === true;
export const isPageChangeSoundEnabled = () => getSetting(SETTINGS.pageChangeSound) === true;
export const isPaperThemeEnabled = () => getSetting(SETTINGS.paperTheme) === true;
export const isPaperChatCardsEnabled = () => getSetting(SETTINGS.paperChatCards) === true;
export const getPageChangeSoundVolumePercent = () => Number(getSetting(SETTINGS.pageChangeSoundVolume));

export function registerSettings({ onPagePointerChange } = {}) {
  const register = (key, label, data) => game.settings.register(MODULE_ID, key, {
    name: `FFXIVTTRPGLayout.Settings.${label}`,
    hint: `FFXIVTTRPGLayout.Settings.${label}Hint`,
    scope: "client",
    config: true,
    ...data,
  });

  register(SETTINGS.pagePointer, "PagePointer", {
    type: Boolean,
    default: true,
    onChange: () => onPagePointerChange?.(),
  });

  register(SETTINGS.pageChangeSound, "PageChangeSound", {
    type: Boolean,
    default: true,
  });

  register(SETTINGS.pageChangeSoundVolume, "PageChangeSoundVolume", {
    hint: "",
    type: Number,
    range: { min: 0, max: 100, step: 5 },
    default: 50,
  });

  register(SETTINGS.paperTheme, "PaperTheme", {
    type: Boolean,
    default: false,
    requiresReload: true,
  });

  register(SETTINGS.paperChatCards, "PaperChatCards", {
    type: Boolean,
    default: false,
    requiresReload: true,
  });
}
