// Sdílený díl: posun hodnoty entity o krok (šipky − / + a ◀ ▶; 25. 11. 2026, karta Topení a Okno
// nastavení). Vlastní akce (např. mqtt.publish do regulátoru Tecomat) má přednost; jinak number /
// input_number o krok v mezích, select / input_select na další nebo předchozí volbu, časy „HH:MM“
// v input_datetime o krok minut.
import type { HaAction } from "../core/actions";
import type { HomeAssistant } from "../core/types";

export interface StepTarget {
  entity?: string;
  step?: number;
  up_action?: HaAction;
  down_action?: HaAction;
  /** Šipky přes Tecomat (výchozí ano u entit *.tc_*); false = nastavit hodnotu přímo. */
  tecomat?: boolean;
}

/**
 * Šipky přes Tecomat (27. 11. 2026, tok Node-RED „Tecomat TČ“): krok = zpráva „1“ na
 * tecomat/tc/step/<klíč>/up|down, klíč je ID entity bez druhu a „tc_“ (number.tc_ekv_korekce →
 * ekv_korekce). Výchozí zapnuto u entit s „tc_“; jinde se nic nemění.
 */
export function tecomatTopic(entity: string | undefined, dir: 1 | -1, on: boolean | undefined = true): string | undefined {
  if (on === false || !entity) return undefined;
  const m = /^(number|select|input_number|input_select|input_datetime)\.tc_(.+)$/.exec(entity);
  return m ? `tecomat/tc/step/${m[2]}/${dir > 0 ? "up" : "down"}` : undefined;
}

/** #290: volba Tecomat se v editoru ukáže jen tomu, kdo má v kartě entitu s „tc_“ (ostatní ji nepotřebují). */
export function usesTecomat(cfg: unknown): boolean {
  try {
    return /(number|select|input_number|input_select|input_datetime)\.tc_/.test(JSON.stringify(cfg ?? {}));
  } catch {
    return false;
  }
}

export async function stepEntity(
  hass: HomeAssistant | undefined,
  s: StepTarget,
  dir: 1 | -1,
  run: (a: HaAction, entity?: string) => void,
  call: (domain: string, service: string, data: Record<string, unknown>) => Promise<unknown> | void,
): Promise<void> {
  const act = dir > 0 ? s.up_action : s.down_action;
  if (act) return run(act, s.entity);
  if (!s.entity) return;
  const topic = tecomatTopic(s.entity, dir, s.tecomat);
  if (topic) {
    await call("mqtt", "publish", { topic, payload: "1" });
    return;
  }
  const d = s.entity.split(".")[0];
  const st = hass?.states?.[s.entity];
  if (d === "select" || d === "input_select") {
    await call(d, dir > 0 ? "select_next" : "select_previous", { entity_id: s.entity, cycle: false });
    return;
  }
  if (d === "input_datetime") {
    const m = /^(\d{1,2}):(\d{2})/.exec(String(st?.state ?? ""));
    if (!m) return;
    const mins = (Number(m[1]) * 60 + Number(m[2]) + dir * (s.step ?? 15) + 1440) % 1440;
    await call("input_datetime", "set_datetime", { entity_id: s.entity, time: `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}:00` });
    return;
  }
  const cur = Number(st?.state);
  if (!Number.isFinite(cur)) return;
  const step = s.step ?? Number(st?.attributes?.step ?? 0.5);
  const min = Number(st?.attributes?.min ?? -Infinity);
  const max = Number(st?.attributes?.max ?? Infinity);
  const v = Math.min(max, Math.max(min, Math.round((cur + dir * step) / step) * step));
  await call(d === "input_number" ? "input_number" : "number", "set_value", { entity_id: s.entity, value: +v.toFixed(3) });
}
