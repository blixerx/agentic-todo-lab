/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  env: {
    node: true,
    es2020: true,
  },
  plugins: ["@typescript-eslint"],
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "prettier",
  ],
  parserOptions: {
    ecmaVersion: "latest",
    sourceType: "module",
  },
  overrides: [
    {
      files: ["**/*.ts", "**/*.tsx"],
      parser: "@typescript-eslint/parser",
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },
  ],
  ignorePatterns: [
    "node_modules/",
    "dist/",
    "apps/*/dist/",
    "packages/*/dist/",
    "coverage/",
    "demo/*.js",
    "pnpm-lock.yaml",
  ],
  rules: {
    // Rely on TypeScript for many correctness checks; keep linting focused
    // on clear issues and avoid over-constraining this example repo.
    "@typescript-eslint/no-explicit-any": "off",
    "@typescript-eslint/no-floating-promises": "off",
  },
};
