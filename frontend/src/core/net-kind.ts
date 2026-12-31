// Mapa sítě: druh zařízení (ikona) podle názvu, modelu a role. Zdroj typ často neví nebo ho má špatně,
// proto rozhoduje hlavně název; v editoru jde druh u každého zařízení změnit.
import type { NetRole } from "./net-map";

/** Druh → ikona Vi. Pořadí = pořadí ve výběru v editoru. */
export const NET_KINDS: Record<string, string> = {
  internet: "vi:internet",
  router: "vi:unifi-udm-pro-max",
  switch: "vi:unifi-switch",
  ap: "vi:unifi-ap-round",
  phone: "vi:phone",
  tablet: "vi:tablet",
  laptop: "vi:laptop",
  computer: "vi:pc-tower",
  tv: "vi:tv",
  console: "vi:game-console",
  speaker: "vi:speaker",
  server: "vi:server-rack-unit",
  nas: "vi:nas",
  board: "vi:raspberry-pi",
  printer: "vi:printer",
  printer3d: "vi:printer-3d",
  camera: "vi:unifi-dome",
  camera_bullet: "vi:unifi-bullet",
  doorbell: "vi:doorbell",
  hue: "vi:hue-bridge",
  zigbee: "vi:zigbee-gateway",
  esp: "vi:esp-board",
  plug: "vi:smart-plug",
  light: "vi:ceiling-light",
  pump: "vi:circulator",
  heatpump: "vi:heat-pump",
  climate: "vi:air-conditioner",
  inverter: "vi:inverter",
  charger: "vi:ev-charger",
  washer: "vi:washer",
  dryer: "vi:dryer",
  dishwasher: "vi:dishwasher",
  vacuum: "vi:robot-vacuum",
  garage: "vi:garage-door",
  blinds: "vi:blinds",
  unknown: "vi:network-device",
};

// Pořadí rozhoduje: „ESP32 – Bluetooth“ je deska, „Zásuvka – TV“ zásuvka.
const RULES: [string, RegExp][] = [
  ["esp", /\besp(32|8266|home|ressif)?\b|esp-|tasmota|wemos|nodemcu/i],
  ["board", /raspberry|\brpi|odroid|orange ?pi/i],
  ["zigbee", /slzb|zigbee|z-?wave|conbee|thread|skyconnect|\bzha\b|smlight/i],
  ["hue", /hue.?bridge|philips.?hue|\bhue\b/i],
  ["plug", /z[aá]suvk|\bplug\b|socket|outlet|\bshelly.?plug/i],
  ["doorbell", /doorbell|zvonek|intercom/i],
  ["printer3d", /bambu|prusa|ender|creality|3d/i],
  ["printer", /printer|tisk[aá]rn|laserjet|officejet|epson|brother|\bcanon\b/i],
  ["dryer", /su[sš]i[cč]k|dryer|tumble/i],
  ["washer", /pra[cč]k|washer|washing/i],
  ["dishwasher", /my[cč]k|dishwasher/i],
  ["vacuum", /roborock|roomba|vysava[cč]|vacuum|dreame|deebot/i],
  ["heatpump", /tepeln[eé].{0,2}[cč]erpadl|heat.?pump|luxtronik/i],
  ["pump", /cirkula|[cč]erpadl|\bpump/i],
  ["inverter", /solax|solar|inverter|st[rř][ií]da[cč]|fronius|growatt|goodwe|victron|\bfve\b|photovolt/i],
  ["charger", /wallbox|charger|nab[ií]je[cč]|\bevse\b|go-?e\b/i],
  ["garage", /gar[aá][zž]|garage|vrata|\bgate\b|br[aá]na/i],
  ["blinds", /tahoma|somfy|[zž]aluzi|rolet|blind|shutter/i],
  ["climate", /klima|aircon|air.?condition|daikin|thermostat|termostat/i],
  ["console", /\bps[345]\b|playstation|xbox|nintendo|konzole|steam ?deck/i],
  ["tv", /\btv\b|televi|chromecast|apple ?tv|shield|bravia|webos|kodi|fire ?stick|roku/i],
  ["speaker", /sonos|homepod|speaker|reproduktor|echo|receiver|denon|yamaha/i],
  ["tablet", /\btab\b|tablet|ipad|\btab[ -]/i],
  ["laptop", /\bntb\b|laptop|notebook|macbook|thinkpad|surface/i],
  ["phone", /\btel\b|phone|telefon|mobil|iphone|galaxy|pixel|xiaomi|\bredmi/i],
  ["camera_bullet", /bullet|instant/i],
  ["camera", /camera|kamera|\bcam\b|\bg[3-6]\b|reolink|hikvision|dahua|turret|dome/i],
  ["nas", /\bnas\b|synology|qnap|truenas|\bunas\b/i],
  ["server", /server|proxmox|docker|\bhost\b|unvr|\bnvr\b/i],
  ["computer", /\bpc\b|desktop|workstation|imac|po[cč][ií]ta[cč]/i],
  ["light", /light|sv[eě]tl|lamp|wled|\bled\b/i],
];

export function guessKind(name: string, role: NetRole, model?: string, type?: string): string {
  if (role === "internet") return "internet";
  if (role === "gateway") return "router";
  if (role === "switch" || role === "ap") return role;
  // „camera“ ze zdroje je spolehlivé (UniFi Protect), „printer“ a podobné ne.
  // Kamera UniFi podle modelu: jméno bývá podle místa („Brána“, „Garáž“) a svádělo by k jiné ikoně.
  if (type === "camera" || (/^(uvc |g[3-6]\b|ai (pro|360|bullet|turret|dome|theta|lpr|dslr))/i.test(model ?? "") && !/doorbell/i.test(model ?? ""))) return /bullet|pro|instant/i.test(`${name} ${model ?? ""}`) ? "camera_bullet" : "camera";
  for (const text of [name, model ?? ""]) for (const [k, re] of RULES) if (text && re.test(text)) return k;
  return "unknown";
}

/** Ikona druhu; u prvků UniFi podle modelu. */
export function kindIcon(kind: string | undefined, model?: string): string {
  const m = (model ?? "").toLowerCase();
  if (kind === "router") return /pro.?max/.test(m) ? "vi:unifi-udm-pro-max" : /\bse\b/.test(m) ? "vi:unifi-udm-se" : /express/.test(m) ? "vi:unifi-express" : /ultra/.test(m) ? "vi:unifi-ucg-ultra" : /fiber/.test(m) ? "vi:unifi-cg-fiber" : /gateway max/.test(m) ? "vi:unifi-cg-max" : /udr|dream router/.test(m) ? "vi:unifi-udr" : NET_KINDS.router;
  if (kind === "switch") return /flex mini/.test(m) ? "vi:unifi-switch-flex-mini" : /flex/.test(m) ? "vi:unifi-usw-flex" : /ultra/.test(m) ? "vi:unifi-usw-ultra" : /lite/.test(m) ? "vi:unifi-switch-lite" : NET_KINDS.switch;
  if (kind === "ap") return /mesh/.test(m) ? "vi:unifi-u6-mesh" : /wall/.test(m) ? "vi:unifi-ap-inwall" : /outdoor/.test(m) ? "vi:unifi-u7-outdoor" : NET_KINDS.ap;
  return NET_KINDS[kind ?? ""] ?? NET_KINDS.unknown;
}
