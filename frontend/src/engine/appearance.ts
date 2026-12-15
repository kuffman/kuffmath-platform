export type Appearance = "system" | "light" | "dark";
export const APPEARANCE_KEY = "kuffmath.appearance.v1";
type PreferenceStore = Pick<Storage, "getItem" | "setItem">;
export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}
export function readAppearance(store?: PreferenceStore): Appearance {
  try { const value = (store ?? window.localStorage).getItem(APPEARANCE_KEY); return isAppearance(value) ? value : "system"; }
  catch { return "system"; }
}
export function saveAppearance(value: Appearance, store?: PreferenceStore): void {
  if (!isAppearance(value)) return;
  try { (store ?? window.localStorage).setItem(APPEARANCE_KEY, value); } catch { /* current session preference still works */ }
}
export function resolveAppearance(value: Appearance, systemDark: boolean): "light" | "dark" {
  return value === "system" ? (systemDark ? "dark" : "light") : value;
}
