// Kontrola CSS uvnitř Lit šablon (css`...`) proti cíli chrome >= 119.
export default {
  customSyntax: "postcss-lit",
  plugins: ["stylelint-no-unsupported-browser-features"],
  rules: {
    "plugin/no-unsupported-browser-features": [
      true,
      {
        browsers: ["chrome >= 119"],
        severity: "error",
        ignorePartialSupport: true,
      },
    ],
  },
};
