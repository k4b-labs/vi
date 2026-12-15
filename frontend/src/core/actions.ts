// Sdílený díl: akce při ťuknutí a podržení (21. 11. 2026). Zápis je stejný jako u
// vestavěných karet HA (tap_action, hold_action), takže si rozumí s ostatními kartami:
//   { action: none | toggle | more-info | perform-action | navigate | url, ... }
// Starší "call-service" s "service" se bere jako perform-action. confirmation: true nebo { text }.
import { resolveItem, serviceFor } from "./entity-actions";
import type { HomeAssistant } from "./types";

export type HaActionType = "none" | "toggle" | "more-info" | "perform-action" | "navigate" | "url" | "popup" | "vi-popup";

export interface HaAction {
  action: HaActionType | "call-service";
  /** Entita akce (jinak entita části karty). */
  entity?: string;
  perform_action?: string;
  /** Starší zápis HA. */
  service?: string;
  data?: Record<string, unknown>;
  target?: Record<string, unknown>;
  navigation_path?: string;
  url_path?: string;
  /** Akce „Otevřít popup“: adresa popupu, např. "#kuchyn" (karta Vi – Popup kdekoli na dashboardu). */
  popup?: string;
  confirmation?: boolean | { text?: string };
}

export const ACTION_TYPES: HaActionType[] = ["none", "toggle", "more-info", "perform-action", "navigate", "url", "popup"];

/** Adresa popupu ve tvaru "#nazev" (bez mezer); prázdná → "#popup". */
export function normalizeHash(h: unknown): string {
  const s = String(h ?? "")
    .trim()
    .replace(/^#+/, "")
    .replace(/\s+/g, "-");
  return `#${s || "popup"}`;
}

/** Otevře popup: přidá jeho adresu (#nazev) k aktuální stránce; otevře ho parts/popup-router.ts. */
export function navigateToPopup(hash: string): void {
  history.pushState(null, "", `${location.pathname}${location.search}${normalizeHash(hash)}`);
  window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
}
/** Akce Vi: karta entity v popupu (parts/popup.ts). Nabízí ji jen část karty, která ji umí (seznam světel). */
export const POPUP_ACTION: HaActionType = "vi-popup";

/** Mění akce stav (a má smysl ji potvrzovat)? */
export const changesState = (a: HaAction | undefined): boolean => !!a && (a.action === "toggle" || a.action === "perform-action" || a.action === "call-service");

export interface ActionContext {
  /** Prvek, ze kterého se posílají události HA (hass-more-info, location-changed). */
  el: HTMLElement;
  hass?: HomeAssistant;
  /** Entita části karty (výchozí cíl pro přepnout a podrobnosti). */
  entity?: string;
  /** Název pro text potvrzení ({name}). */
  name: string;
  /** Výchozí text potvrzení ({name}, {action}). */
  confirmText: string;
  /** Název akce pro {action}. */
  actionLabel: (type: HaActionType) => string;
  ask: (text: string) => Promise<boolean>;
  call: (domain: string, service: string, data: Record<string, unknown>) => Promise<unknown>;
}

/** Provede akci. Vrátí false, když se nic nestalo (žádná akce, zrušené potvrzení). */
export async function runHaAction(a: HaAction | undefined, ctx: ActionContext): Promise<boolean> {
  if (!a || a.action === "none") return false;
  const type: HaActionType = a.action === "call-service" ? "perform-action" : a.action;
  const entity = a.entity ?? ctx.entity;
  if (a.confirmation) {
    const raw = typeof a.confirmation === "object" && a.confirmation.text ? a.confirmation.text : ctx.confirmText;
    const text = raw.replace(/\{(\w+)\}/g, (m, k: string) => (k === "name" ? ctx.name : k === "action" ? ctx.actionLabel(type).toLowerCase() : m));
    if (!(await ctx.ask(text))) return false;
  }
  switch (type) {
    case "toggle": {
      if (!entity) return false;
      const svc = serviceFor(resolveItem({ entity, action: "toggle" }, ctx.hass));
      if (!svc) return false;
      await ctx.call(svc[0], svc[1], svc[2]);
      return true;
    }
    case "more-info":
      if (!entity) return false;
      ctx.el.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: entity }, bubbles: true, composed: true }));
      return true;
    case "perform-action": {
      const name = a.perform_action ?? a.service ?? "";
      const [domain, service] = name.split(".");
      if (!domain || !service) return false;
      // Cíl: entita, oblast, štítek nebo zařízení (návrh 34, bod 7); prázdný cíl se neposílá.
      const target = Object.fromEntries(Object.entries(a.target ?? {}).filter(([, v]) => v !== "" && v !== undefined && v !== null));
      await ctx.call(domain, service, { ...target, ...(a.data ?? {}) });
      return true;
    }
    case "navigate":
      if (!a.navigation_path) return false;
      history.pushState(null, "", a.navigation_path);
      window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
      return true;
    case "popup":
      if (!a.popup) return false;
      navigateToPopup(a.popup);
      return true;
    case "url":
      if (!a.url_path) return false;
      window.open(a.url_path, "_blank", "noopener");
      return true;
  }
  return false;
}
