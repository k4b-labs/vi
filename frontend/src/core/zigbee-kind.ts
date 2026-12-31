// Topologie Zigbee: druh zařízení (ikona) podle modelu, názvu a entit v HA; v editoru jde u každého zařízení změnit.

/** Druh → ikona Vi. Pořadí = pořadí ve výběru v editoru. */
export const ZIGBEE_KINDS: Record<string, string> = {
  coordinator: "vi:zigbee-gateway",
  bulb: "vi:bulb",
  spot: "vi:hue-bulb-gu10",
  ceiling: "vi:ceiling-light",
  pendant: "vi:hue-ensis",
  wall: "vi:wall-light",
  lamp: "vi:lamp-table",
  strip: "vi:led-strip",
  plug: "vi:smart-plug",
  wallswitch: "vi:wall-switch",
  dimmer: "vi:hue-dimmer",
  dial: "vi:hue-tap-dial",
  button: "vi:wireless-button",
  motion: "vi:hue-motion",
  motion_out: "vi:hue-motion-outdoor",
  presence: "vi:presence-sensor",
  contact: "vi:contact-sensor",
  climate: "vi:aqara-temp",
  leak: "vi:leak-sensor",
  smoke: "vi:smoke-detector",
  lux: "vi:light-sensor",
  thermostat: "vi:thermostat",
  blinds: "vi:blinds",
  lock: "vi:lock",
  siren: "vi:siren",
  unknown: "vi:network-device",
};

// Pořadí rozhoduje: „Motion outdoor sensor“ je venkovní čidlo, „Ceiling light … spot“ stropní světlo.
const RULES: [string, RegExp][] = [
  ["dial", /tap dial/i],
  ["dimmer", /dimmer switch|styrbar|rodret/i],
  ["motion_out", /(motion|occupancy).*outdoor|outdoor.*(motion|occupancy)/i],
  ["presence", /presence|mmwave|p[rř][ií]tomnost/i],
  ["motion", /motion|occupancy|pohyb|\bpir\b/i],
  ["contact", /contact|door.*sensor|window.*sensor|door\/window|parasoll|[cč]idlo.*(dve[rř]|okn)/i],
  ["leak", /leak|flood|water.*sensor|z[aá]plav|[uú]nik vody|badring/i],
  ["smoke", /smoke|kou[rř]/i],
  ["thermostat", /radiator|thermostat|termostat|\btrv\b|termohlav/i],
  ["climate", /temperature|humidity|teplom[eě]r|vlhkost|air quality/i],
  ["lux", /illuminance|light sensor/i],
  ["siren", /siren|sir[eé]na/i],
  ["lock", /\block\b|z[aá]mek/i],
  ["blinds", /\bblinds?\b|curtain|\broller\b|\bshades?\b|shutter|[zž]aluzi|rolet|z[aá]v[eě]s\b/i],
  ["plug", /\bplug\b|outlet|socket|z[aá]suvk/i],
  ["strip", /strip|led controller|p[aá]sek/i],
  ["pendant", /ensis|pendant|z[aá]v[eě]sn/i],
  ["ceiling", /ceiling|enrave|tento|strop/i],
  ["spot", /gu10|mr16|\bspot|bodov/i],
  ["wall", /wall (light|lamp)|downward|appear|n[aá]st[eě]nn/i],
  ["lamp", /table lamp|\blamp\b|lampi[cč]/i],
  ["bulb", /bulb|\be27\b|\be14\b|filament|candle|[zž][aá]rovk/i],
  ["button", /button|remote|tla[cč][ií]tk|ovlada[cč]/i],
  ["wallswitch", /relay|switch|vyp[ií]na[cč]|wall module|rel[eé]/i],
];
const DOMAINS: [string, string][] = [["light", "bulb"], ["cover", "blinds"], ["climate", "thermostat"], ["lock", "lock"], ["siren", "siren"], ["switch", "wallswitch"]];

/** Model od výrobce je spolehlivější než název podle místa. */
export function zigbeeKind(name: string, model?: string, entities: string[] = []): string {
  // Světlo není žaluzie, ani když se jmenuje „Žaluzie světlo“.
  const light = entities.some((id) => id.startsWith("light."));
  for (const text of [model, name]) for (const [k, re] of RULES) if (text && !(light && k === "blinds") && re.test(text)) return k;
  return DOMAINS.find(([d]) => entities.some((id) => id.startsWith(`${d}.`)))?.[1] ?? "unknown";
}

export const zigbeeIcon = (kind: string | undefined): string => ZIGBEE_KINDS[kind ?? ""] ?? ZIGBEE_KINDS.unknown;
