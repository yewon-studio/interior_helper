// ESLint 는 Biome 에 없는 규칙만 맡는다: React Compiler 계열 react-hooks 규칙, @next/next 규칙, implied-eval·new-func 금지.
// 나머지 lint 와 포맷은 biome.json 에서 관리한다.
import { defineConfig, globalIgnores } from 'eslint/config';
import nextPlugin from '@next/eslint-plugin-next';
import reactHooks from 'eslint-plugin-react-hooks';
import tsParser from '@typescript-eslint/parser';

export default defineConfig([
  globalIgnores([
    '.next/**',
    'node_modules/**',
    'next-env.d.ts',
    'supabase/**',
    'docs/**',
    'scripts/**',
    'src/shared/contracts/database.types.ts',
  ]),
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      globals: {
        window: 'readonly',
        self: 'readonly',
        global: 'readonly',
        setTimeout: 'readonly',
        setInterval: 'readonly',
        execScript: 'readonly',
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    plugins: { '@next/next': nextPlugin, 'react-hooks': reactHooks },
    rules: {
      ...nextPlugin.configs['core-web-vitals'].rules,
      ...reactHooks.configs['recommended-latest'].rules,
      'no-implied-eval': 'error',
      'no-new-func': 'error',
    },
  },
]);
