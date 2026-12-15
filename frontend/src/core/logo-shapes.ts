// Logo Vi (27. 11. 2026): křivky přesně z souboru docs/brand/vi-logo-original.svg,
// jen barvy přechodů jsou nastavitelné (barevné varianty). Logo K4B Labs je docs/brand/k4b-logo-original.svg.
// Bez písem a bez obrázků: stejné SVG používá balíček (Nastavení Vi, výběr karet) i scripts/brand.mjs.
// Soubor nesmí nic importovat (spouští ho i Node ve skriptu brand.mjs).

/** Barvy loga Vi: tmavá (V a spodek oblouku), střední, jasná (horní oblouk, lístek) a odlesk. */
export interface ViPalette {
  deep: string;
  mid: string;
  bright: string;
  glow: string;
}

/** Původní barvy z loga: fialová → tyrkysová. */
export const VI_ORIGINAL: ViPalette = { deep: "#30255b", mid: "#027792", bright: "#00b1b3", glow: "#4bc3bc" };
/** Původní barvy zesvětlené pro tmavé sklo (dark_logo, Nastavení Vi). */
export const VI_DARK: ViPalette = { deep: "#6a4fd0", mid: "#1f9fc0", bright: "#19d0c8", glow: "#8ae8df" };

/** Smíchá barvu s černou (t > 0) nebo bílou (t < 0); jemné stínování jako v originálu. */
const shade = (hex: string, t: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const to = t > 0 ? 0 : 255;
  const k = Math.abs(t);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (to - v) * k));
  return `rgb(${c.join(",")})`;
};

const V_LEFT =
  "M720.28,1365.79L447.26,760.88L346.69,533.46L274.38,367.63C271.89,361.91 276.10,355.51 282.34,355.55L409.81,356.23C418.51,356.28 488.03,356.65 572.17,417.25C645.27,469.90 672.42,531.69 681.46,552.26L967.67,1203.63C976.64,1224.06 907.07,1335.62 783.94,1372.16C767.31,1377.10 731.05,1389.61 720.28,1365.79Z";
const LEAF =
  "M1235.00,834.20L1364.90,545.00C1413.24,437.39 1515.27,361.23 1664.26,361.82C1697.36,361.95 1729.81,357.76 1745.73,374.26C1750.65,379.37 1748.24,392.06 1747.47,393.90L1632.23,669.75C1618.99,701.45 1591.62,702.35 1553.09,710.52C1470.20,728.09 1369.24,761.20 1278.83,826.07C1271.01,831.69 1218.48,870.98 1235.00,834.20Z";
const BODY =
  "M1801.09,1521.92L1797.98,931.98L1603.54,933.62C1549.02,934.08 1499.72,966.15 1477.21,1015.82L1325.04,1351.24L1201.87,1625.00C1142.12,1757.63 953.54,1779.03 858.80,1665.16C835.32,1636.94 831.47,1617.99 800.85,1548.46C764.09,1464.99 766.29,1473.62 771.32,1461.12C777.24,1446.37 779.44,1449.33 814.23,1440.49C909.06,1416.38 987.14,1342.08 1013.48,1296.66L1087.48,1169.07C1101.82,1144.36 1127.19,1088.91 1146.22,1061.01C1194.58,990.09 1241.85,946.02 1308.07,898.44C1461.58,788.14 1529.24,781.43 1711.01,772.19C1954.42,759.82 2101.53,817.64 2102.70,1039.74L2106.34,1725.32C2106.51,1757.99 1868.42,1761.20 1813.69,1573.88C1809.16,1558.36 1801.10,1523.92 1801.09,1521.92Z";
// Jasná vrstva oblouku: všude kromě sestupného tahu (rozmazaná, aby přechod byl měkký).
const BODY_HI =
  "M-400,-400H3000V2300H-400Z M739.1,1420.8C783.8,1404.4 827.9,1392.7 868.8,1367.3C945.6,1319.6 1035.5,1178.8 1079.0,1098.6L1119.7,1100.5C1088.6,1175.5 1046.3,1247.9 999.0,1314.0L1121.3,1143.8L1120.4,1175.3C1125.4,1181.8 1134.9,1185.4 1139.2,1192.6C1141.6,1196.6 1138.6,1201.4 1140.8,1205.2C1149.4,1220.3 1161.6,1223.4 1176.4,1231.2C1213.7,1203.8 1241.2,1166.5 1271.6,1132.1C1324.1,1072.7 1393.3,1017.3 1469.9,993.2C1453.9,1069.2 1197.6,1641.2 1153.7,1681.7C1102.8,1728.7 1040.4,1730.8 975.5,1734.0C1043.1,1746.0 1118.3,1726.3 1167.3,1676.1C1207.1,1635.2 1224.6,1573.4 1247.6,1522.3C1305.3,1393.9 1362.6,1265.3 1422.0,1137.7C1448.4,1080.9 1468.1,1015.6 1510.0,968.1C1513.9,998.1 1513.8,1027.0 1505.0,1056.2C1489.6,1107.8 1464.0,1156.9 1442.1,1205.8C1405.7,1287.2 1369.5,1368.6 1331.6,1449.3C1296.2,1524.6 1267.2,1606.3 1226.1,1678.5C1214.9,1698.1 1201.7,1715.9 1183.6,1729.7C1136.5,1765.8 1083.3,1772.4 1026.0,1772.5C870.4,1772.7 827.3,1734.9 771.5,1591.9C744.8,1523.4 732.0,1496.9 739.1,1420.8Z";

const stops = (list: [number, string][]): string =>
  list.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("");

/** Poměr stran loga (šířka / výška) podle viewBox. */
export const VI_ASPECT = 1880 / 1460;

/** Logo Vi jako SVG. `id` odliší přechody, když je na stránce víc log; `extra` = další atributy <svg>. */
export const viLogoSvg = (p: ViPalette = VI_ORIGINAL, id = "vi", extra = ""): string => {
  const { deep, mid, bright, glow } = p;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="250 335 1880 1460" ${extra}>
  <defs>
    <linearGradient id="${id}V" gradientUnits="userSpaceOnUse" x1="766" y1="796.5" x2="532.5" y2="900.5">${stops([[0, shade(deep, 0.12)], [0.2, deep], [0.8, deep], [1, shade(deep, 0.14)]])}</linearGradient>
    <linearGradient id="${id}L" gradientUnits="userSpaceOnUse" x1="1705.3" y1="393.6" x2="1273.9" y2="782.1">${stops([[0, glow], [0.15, bright], [0.25, shade(bright, 0.05)], [1, shade(mid, 0.3)]])}</linearGradient>
    <linearGradient id="${id}D" gradientUnits="userSpaceOnUse" x1="2052.2" y1="430.6" x2="1849" y2="601.1">${stops([[0, glow], [0.1, bright], [0.3, shade(bright, 0.08)], [0.5, mid], [1, shade(deep, 0.05)]])}</linearGradient>
    <linearGradient id="${id}A" gradientUnits="userSpaceOnUse" x1="1023.9" y1="1199.9" x2="1186.3" y2="1646.3">${stops([[0, shade(deep, 0.05)], [0.3, deep], [1, shade(deep, 0.02)]])}</linearGradient>
    <linearGradient id="${id}R" gradientUnits="userSpaceOnUse" x1="2052.1" y1="923.6" x2="1476.8" y2="1479.2">${stops([[0, glow], [0.1, bright], [0.2, bright], [0.4, mid], [0.7, shade(mid, 0.15)], [1, shade(deep, -0.15)]])}</linearGradient>
    <clipPath id="${id}C"><path d="${BODY}"/></clipPath>
    <filter id="${id}F" filterUnits="userSpaceOnUse" x="0" y="0" width="2576" height="1886"><feGaussianBlur stdDeviation="28"/></filter>
  </defs>
  <path d="${V_LEFT}" fill="url(#${id}V)"/>
  <path d="${LEAF}" fill="url(#${id}L)"/>
  <circle cx="1950.7" cy="515.9" r="156.3" fill="url(#${id}D)"/>
  <path d="${BODY}" fill="url(#${id}A)"/>
  <g clip-path="url(#${id}C)"><g filter="url(#${id}F)"><path fill-rule="evenodd" fill="url(#${id}R)" d="${BODY_HI}"/></g></g>
</svg>`;
};
