import { rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// Jediný výstupní soubor custom_components/vi/frontend/vi.js.
// Lit a vše ostatní se zabalí dovnitř (žádné vnější požadavky za běhu).
// Cíl chrome119: nejslabší podporované zařízení (Galaxy Tab S2, Android 7).
// Produkční sestavení (výchozí) je bez vývojových nástrojů; testovací HA dostává `vite build --mode dev`.
export default defineConfig(({ command, mode }) => ({
  // Označení vývojové podoby v Nastavení Vi (deploy-ostry.ps1), ve vydání prázdné.
  define: { __VI_BUILD__: JSON.stringify(process.env.VI_BUILD ?? "") },
  resolve: {
    alias:
      command !== "build" || mode === "dev"
        ? []
        : [{ find: /^\.\/dev-hooks$/, replacement: fileURLToPath(new URL("./src/dev-hooks.prod.ts", import.meta.url)) }],
  },
  plugins: [
    {
      // Části s jazyky mají v názvu otisk obsahu: staré se před sestavením smažou.
      name: "vi-clean-i18n",
      apply: "build",
      buildStart: () => rmSync(fileURLToPath(new URL("../custom_components/vi/frontend/i18n", import.meta.url)), { recursive: true, force: true }),
    },
  ],
  build: {
    target: "chrome119",
    cssTarget: "chrome119",
    outDir: "../custom_components/vi/frontend",
    emptyOutDir: false,
    sourcemap: false,
    minify: true,
    reportCompressedSize: true,
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: () => "vi.js",
    },
    // Jazyky kromě angličtiny jako samostatné části vedle vi.js (načtou se podle jazyka uživatele).
    rollupOptions: { output: { chunkFileNames: "i18n/[name]-[hash].js" } },
  },
  test: {
    include: ["test/**/*.test.{ts,mjs}"],
    setupFiles: ["test/setup-i18n.ts"],
  },
}));
