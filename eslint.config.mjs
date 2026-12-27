import typescriptEslint from '@typescript-eslint/eslint-plugin';
import typescriptParser from '@typescript-eslint/parser';
import importPlugin from 'eslint-plugin-import';
import reactPlugin from 'eslint-plugin-react';
import reactHooksPlugin from 'eslint-plugin-react-hooks';

export default [
  // Global ignores
  {
    ignores: [
      'node_modules/**',
      '.next/**',
      'out/**',
      'dist/**',
      'build/**',
      '*.config.js',
      '*.config.mjs',
      'next-env.d.ts',
    ],
  },

  // Base configuration for all files
  {
    files: ['**/*.{ts,tsx,js,jsx}'],
    languageOptions: {
      parser: typescriptParser,
      parserOptions: {
        ecmaVersion: 2023,
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
        project: './tsconfig.json',
      },
      globals: {
        React: 'readonly',
        JSX: 'readonly',
        NodeJS: 'readonly',
      },
    },
    settings: {
      react: {
        version: 'detect',
      },
      'import/resolver': {
        typescript: {
          alwaysTryTypes: true,
          project: './tsconfig.json',
        },
      },
    },
    plugins: {
      '@typescript-eslint': typescriptEslint,
      import: importPlugin,
      react: reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    rules: {
      // ===== Google TypeScript Style Guide =====

      // Naming Conventions
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
          trailingUnderscore: 'forbid',
        },
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          selector: 'enumMember',
          format: ['UPPER_CASE'],
        },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: {
            regex: '^I[A-Z]',
            match: false,
          },
        },
        {
          selector: 'typeAlias',
          format: ['PascalCase'],
        },
      ],

      // Type Inference
      '@typescript-eslint/no-inferrable-types': 'error',

      // Array Types - prefer T[] over Array<T>
      '@typescript-eslint/array-type': ['error', { default: 'array' }],

      // No any
      '@typescript-eslint/no-explicit-any': 'warn',

      // Consistent Type Definitions - prefer interface
      '@typescript-eslint/consistent-type-definitions': ['error', 'interface'],

      // Type Imports
      '@typescript-eslint/consistent-type-imports': [
        'error',
        {
          prefer: 'type-imports',
          fixStyle: 'separate-type-imports',
          disallowTypeAnnotations: false,
        },
      ],

      // No unused vars
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      // Prefer nullish coalescing - downgraded to warning
      // Many legitimate || cases exist, so we don't enforce this strictly
      '@typescript-eslint/prefer-nullish-coalescing': 'warn',

      // Prefer optional chain
      '@typescript-eslint/prefer-optional-chain': 'error',

      // No floating promises
      '@typescript-eslint/no-floating-promises': 'warn',

      // Await thenable
      '@typescript-eslint/await-thenable': 'error',

      // ===== Code Quality =====

      // Console
      'no-console': ['warn', { allow: ['warn', 'error'] }],

      // Webbläsarens alert/confirm/prompt: använd useConfirm() (components/common) så att alla frågor är modaler
      'no-alert': 'error',

      // Prefer const
      'prefer-const': 'error',

      // No var
      'no-var': 'error',

      // Prefer arrow functions
      'prefer-arrow-callback': 'error',

      // ===== React Best Practices =====

      // JSX curly braces only when needed
      'react/jsx-curly-brace-presence': ['error', { props: 'never', children: 'never' }],

      // Self-closing components
      'react/self-closing-comp': ['error', { component: true, html: true }],

      // No unescaped entities - downgraded to warning for Swedish text
      'react/no-unescaped-entities': 'warn',

      // React in scope (not needed in React 17+)
      'react/react-in-jsx-scope': 'off',

      // Prop types (not needed with TypeScript)
      'react/prop-types': 'off',

      // ===== React Hooks =====
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',

      // ===== Import Order =====
      'import/order': [
        'warn',  // Downgraded to warning - some edge cases are hard to auto-fix
        {
          groups: ['builtin', 'external', 'internal', ['parent', 'sibling'], 'index', 'object', 'type'],
          pathGroups: [
            {
              pattern: 'react',
              group: 'external',
              position: 'before',
            },
            {
              pattern: 'next/**',
              group: 'external',
              position: 'before',
            },
            {
              pattern: '@mui/**',
              group: 'external',
              position: 'after',
            },
            {
              pattern: '@/**',
              group: 'internal',
              position: 'after',
            },
          ],
          pathGroupsExcludedImportTypes: ['react'],
          'newlines-between': 'never',
          alphabetize: {
            order: 'asc',
            caseInsensitive: true,
          },
        },
      ],

      // No duplicate imports
      'import/no-duplicates': 'error',

      // ===== Additional Best Practices =====

      // Eqeqeq
      eqeqeq: ['error', 'always'],

      // No implicit coercion
      'no-implicit-coercion': 'error',

      // Prefer template literals
      'prefer-template': 'error',

      // No nested ternary
      'no-nested-ternary': 'warn',

      // Max params
      'max-params': ['warn', 4],

      // Complexity - increased for complex business logic
      complexity: ['warn', 25],
    },
  },

  // Special rules for .tsx files
  {
    files: ['**/*.tsx'],
    rules: {
      // Allow PascalCase for React components
      '@typescript-eslint/naming-convention': 'off',
    },
  },

  // Special rules for App Router files
  {
    files: ['app/**/*.{ts,tsx}'],
    rules: {
      // Next.js App Router allows default exports
      'import/no-default-export': 'off',
    },
  },

  // Special rules for API routes and auth
  {
    files: ['app/api/**/*.ts', 'app/api/auth/**/*.ts'],
    rules: {
      // Next.js API routes require specific function names (GET, POST, PUT, DELETE, etc.)
      // Auth providers may have specific naming (AzureADProvider, etc.)
      '@typescript-eslint/naming-convention': 'off',
    },
  },

  // Special rules for type definitions (database schemas, API types)
  {
    files: ['types/**/*.ts'],
    rules: {
      // Database schemas and API types often use snake_case to match database/API conventions
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
          trailingUnderscore: 'forbid',
        },
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          selector: 'enumMember',
          format: ['UPPER_CASE'],
        },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: {
            regex: '^I[A-Z]',
            match: false,
          },
        },
        {
          selector: 'typeAlias',
          format: ['PascalCase'],
        },
        {
          // Allow snake_case for object properties (database columns, API fields)
          selector: 'property',
          format: ['camelCase', 'snake_case', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
      ],
    },
  },

  // Special rules for environment variable declarations
  {
    files: ['env.d.ts'],
    rules: {
      // Environment variables are UPPER_CASE by convention
      '@typescript-eslint/naming-convention': 'off',
    },
  },

  // Special rules for hooks and contexts (can use database snake_case properties and HTTP headers)
  {
    files: ['hooks/**/*.ts', 'contexts/**/*.tsx'],
    rules: {
      // Allow snake_case for object properties (database columns) and HTTP headers (Content-Type, etc)
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase', 'PascalCase'],
          leadingUnderscore: 'allow',
          trailingUnderscore: 'forbid',
        },
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          selector: 'function',
          format: ['camelCase', 'PascalCase'],
        },
        {
          selector: 'property',
          format: null,  // Allow any format for properties (HTTP headers, database columns, etc)
        },
      ],
    },
  },

  // Special rules for case helpers (maps Swedish API statuses and database columns)
  {
    files: ['lib/case-helpers.ts'],
    rules: {
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          // Allow any format for properties (Swedish status names, snake_case database columns)
          selector: 'property',
          format: null,
        },
      ],
    },
  },

  // Special rules for configuration files (theme, rbac, auth, etc.)
  {
    files: ['lib/theme.ts', 'lib/rbac.ts', 'lib/auth.ts'],
    rules: {
      // Allow any naming for imports (external libraries), route paths and Material UI component names
      '@typescript-eslint/naming-convention': [
        'error',
        {
          selector: 'default',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
          trailingUnderscore: 'forbid',
        },
        {
          selector: 'variable',
          format: ['camelCase', 'UPPER_CASE', 'PascalCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'import',
          format: ['camelCase', 'PascalCase'],
        },
        {
          selector: 'parameter',
          format: ['camelCase'],
          leadingUnderscore: 'allow',
        },
        {
          selector: 'typeLike',
          format: ['PascalCase'],
        },
        {
          // Allow any format for object properties (route paths like "/employment/new", MUI names like "MuiButton")
          selector: 'property',
          format: null,
        },
      ],
    },
  },
];
