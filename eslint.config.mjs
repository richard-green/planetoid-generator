import js from '@eslint/js'
import babelParser from '@babel/eslint-parser'
import svelte from 'eslint-plugin-svelte'
import globals from 'globals'
import svelteConfig from './svelte.config.js'

export default [
  js.configs.recommended,
  ...svelte.configs.recommended,
  {
    ignores: ['node_modules/*', 'dist/*'],
  },
  {
    languageOptions: {
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
  },
  {
    files: ['**/*.ts'],
    languageOptions: {
      parser: babelParser,
      parserOptions: {
        requireConfigFile: false,
        babelOptions: { parserOpts: { plugins: ['typescript'] } },
      },
    },
  },
  {
    files: ['**/*.svelte'],
    languageOptions: {
      parserOptions: {
        parser: '@babel/eslint-parser',
        requireConfigFile: false,
        babelOptions: { parserOpts: { plugins: ['typescript'] } },
        svelteConfig: { compilerOptions: svelteConfig.compilerOptions },
      },
    },
  },
  {
    files: ['**/*.ts', '**/*.svelte'],
    rules: {
      // The core rules do not understand TypeScript's type namespace.
      'no-undef': 'off',
      'no-unused-vars': 'off',
    },
  },
  {
    rules: {
      // Override or add rule settings here.
    },
  },
]
