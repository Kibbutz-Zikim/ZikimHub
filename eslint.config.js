// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import i18next from 'eslint-plugin-i18next';
import globals from 'globals';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**', 'coverage/**', '**/*.d.ts'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'react-hooks': reactHooks, 'jsx-a11y': jsxA11y },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.flatConfigs.recommended.rules,
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  // ADR 0008: no hard-coded user-visible text in UI code. Tests are exempt.
  {
    files: ['{hub,packages,apps,scripts}/**/*.tsx'],
    ignores: ['**/*.test.tsx'],
    plugins: { i18next },
    rules: {
      'i18next/no-literal-string': ['error', { mode: 'jsx-text-only' }],
    },
  },
  // ADR 0001 / 0007: a sub-app may import only its own files, @zikim/sdk and @zikim/ui.
  {
    files: ['apps/**/*.{ts,tsx}', 'scripts/new-app-template/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@supabase/*', '@mantine/*'],
              message: 'Sub-apps use @zikim/sdk and @zikim/ui instead (ADR 0001).',
            },
            {
              group: ['react-router', 'react-router-dom'],
              message:
                'Sub-apps have no router yet: switch views with React state or Tabs. The hub header links home.',
            },
            {
              group: ['**/hub/**', '**/packages/**', '../../*'],
              message: 'Sub-apps may only import from their own folder, @zikim/sdk and @zikim/ui.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.{js,mjs}', '*.config.ts'],
    languageOptions: { globals: { ...globals.node } },
  },
);
