import tseslint from 'typescript-eslint';
export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'tests/e2e/shots'] },
  ...tseslint.configs.recommended,
  { rules: { '@typescript-eslint/no-explicit-any': 'error', eqeqeq: 'error', 'no-console': ['error', { allow: ['warn', 'error'] }] } },
  { files: ['tools/**', 'tests/e2e/**'], rules: { 'no-console': 'off' } },
);
