import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const JST_HINT =
  "端末のタイムゾーンで表示が変わります（#130, #134）。options に timeZone: JST_TIME_ZONE（src/utils/flightTime.ts、Zulu 表示なら 'UTC'）を渡すか、formatJstWallClockTime() を使ってください。";
const noTimeZone = ":not(:has(Property[key.name='timeZone']))";

const timeZoneRules = [
  {
    selector: `CallExpression[callee.property.name=/^toLocale(Date|Time)String$/]${noTimeZone}`,
    message: `toLocaleDateString/toLocaleTimeString に timeZone がありません。${JST_HINT}`,
  },
  {
    selector: `CallExpression[callee.property.name='toLocaleString']:matches([callee.object.callee.name='Date'], :has(Property[key.name=/^(year|month|day|weekday|hour|minute|second)$/]))${noTimeZone}`,
    message: `Date の toLocaleString に timeZone がありません。${JST_HINT}`,
  },
  {
    selector: `NewExpression[callee.object.name='Intl'][callee.property.name='DateTimeFormat']${noTimeZone}`,
    message: `Intl.DateTimeFormat に timeZone がありません。${JST_HINT}`,
  },
  {
    selector: "CallExpression[callee.property.name=/^get(Hours|Minutes|Date|Day|Month)$/][arguments.length=0]",
    message: `Date の getHours/getMinutes/getDate/getDay/getMonth は端末のタイムゾーンの値です。${JST_HINT}`,
  },
];

export default tseslint.config(
  { ignores: ['dist', 'temp/**', '*.txt', '*.ps1', '*-original.tsx', 'archive/**', 'api/**', 'scripts/**'] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/prefer-as-const': 'error',
      '@typescript-eslint/no-unused-vars': ['error', {
        argsIgnorePattern: '^_',
        varsIgnorePattern: '^_',
        destructuredArrayIgnorePattern: '^_',
        caughtErrorsIgnorePattern: '^_',
      }],
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/ban-ts-comment': 'error',
      'prefer-const': 'error',
      'no-case-declarations': 'error',
      'no-useless-catch': 'error',
      'no-restricted-syntax': ['error', ...timeZoneRules],
      // 'import/order': プラグイン未インストールのため一時無効化
    },
  },
  {
    files: ['src/utils/flightTime.ts', '**/__tests__/**', '**/*.test.{ts,tsx}', 'e2e/**', 'vite/**'],
    rules: { 'no-restricted-syntax': 'off' },
  }
);
