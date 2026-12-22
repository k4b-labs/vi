import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { VI_VERSION } from "../src/const";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

it("číslo verze je všude stejné (manifest, const.py, package.json, const.ts)", () => {
  const manifest = JSON.parse(read("../../custom_components/vi/manifest.json")).version;
  expect(VI_VERSION).toBe(manifest);
  expect(JSON.parse(read("../package.json")).version).toBe(manifest);
  expect(/VERSION: Final = "([^"]+)"/.exec(read("../../custom_components/vi/const.py"))?.[1]).toBe(manifest);
});
