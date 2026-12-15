import js from "@eslint/js";
import tseslint from "typescript-eslint";
import compat from "eslint-plugin-compat";
import globals from "globals";

// eslint-plugin-compat čte cílové prohlížeče z "browserslist" v package.json (chrome >= 119)
// a upozorní na webová API, která Chrome 119 nezná.
export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  compat.configs["flat/recommended"],
  {
    languageOptions: { globals: globals.browser },
    rules: {
      "compat/compat": "error",
    },
  },
);
