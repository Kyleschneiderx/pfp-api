import js from '@eslint/js';
import globals from 'globals';
import importPlugin from 'eslint-plugin-import';
import nodePlugin from 'eslint-plugin-n';
import jestPlugin from 'eslint-plugin-jest';
import prettierConfig from 'eslint-config-prettier';
import prettierPlugin from 'eslint-plugin-prettier';

export default [
    js.configs.recommended,
    ...nodePlugin.configs['flat/mixed-esm-and-cjs'],
    {
        files: ['**/*.js', '**/*.cjs'],
        languageOptions: {
            ecmaVersion: 2022,
            sourceType: 'module',
            globals: {
                ...globals.node,
                __dirname: 'readonly',
            },
        },
        plugins: {
            import: importPlugin,
            prettier: prettierPlugin,
        },
        rules: {
            ...importPlugin.configs.recommended.rules,
            'prettier/prettier': 'error',
            'no-console': 'off',
            'no-underscore-dangle': 'off',
            'no-param-reassign': 'off',
            'func-names': 'off',
            'no-process-exit': 'off',
            'object-shorthand': 'off',
            'class-methods-use-this': 'off',
            'no-unsafe-optional-chaining': 'off',
            camelcase: 'off',
            'no-unused-vars': 'warn',
            'no-nested-ternary': 'off',
            'import/prefer-default-export': 'warn',
            'import/extensions': 'off',
            'import/no-extraneous-dependencies': 'off',
            'import/default': 'off',
            'import/namespace': 'off',
            'n/no-unpublished-import': 'off',
            'n/no-missing-import': 'off',
            'n/no-unsupported-features/node-builtins': 'off',
            'no-constant-binary-expression': 'off',
            strict: 1,
        },
    },
    {
        files: ['**/*.test.js', '**/jest/**/*.js', '**/configs/jest-env.js', '**/core/app-test.js', '**/database/factories/**', '**/jest/mocks/**'],
        languageOptions: {
            globals: globals.jest,
        },
        plugins: { jest: jestPlugin },
        rules: {
            ...jestPlugin.configs.recommended.rules,
            'jest/no-conditional-expect': 'off',
        },
    },
    prettierConfig,
];
