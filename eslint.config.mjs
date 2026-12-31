import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'playwright-report/**',
      'test-results/**',
    ],
  },
  ...tseslint.configs.recommended,
  {
    files: ['tests/**/*.cjs'],
    rules: {
      // The simulation harness intentionally uses CommonJS so Node can run it without a transpiler.
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
  {
    files: ['src/**/*.ts'],
    languageOptions: {
      sourceType: 'script',
    },
    rules: {
      // Vite concatenates these classic scripts, so cross-file global uses are invisible to per-file lint.
      // The project-wide TypeScript check enforces noUnusedLocals instead.
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },
);
