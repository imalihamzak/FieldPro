import ts from "typescript-eslint";
export default [
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: ts.parser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      "no-dupe-keys": "error",
      "no-constant-binary-expression": "error",
      "no-unreachable": "error",
      "no-debugger": "error",
      "no-fallthrough": "error",
      "no-self-assign": "error",
      "no-duplicate-case": "error",
      "no-unsafe-finally": "error",
    },
  },
];
