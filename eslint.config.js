import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'test-results', 'playwright-report', 'datos-privados', 'bocetos'] },
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
    rules: { '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [jsxA11y.flatConfigs.strict, reactHooks.configs.flat.recommended],
    languageOptions: { globals: globals.browser },
    rules: {
      // Una zona con desplazamiento debe poder recibir el foco para moverla con el teclado.
      'jsx-a11y/no-noninteractive-tabindex': ['error', { roles: ['region'] }],
      // Los textos del ZIP se muestran siempre como texto, nunca como HTML.
      'no-restricted-syntax': [
        'error',
        {
          selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']",
          message: 'Los datos del ZIP nunca se interpretan como HTML.',
        },
        {
          selector:
            "AssignmentExpression[left.property.name=/^(innerHTML|outerHTML)$/], CallExpression[callee.property.name='insertAdjacentHTML']",
          message: 'Los datos del ZIP nunca se interpretan como HTML.',
        },
      ],
    },
  },
  // Modelos y movimientos portados de los bocetos: geometría, sin datos de nadie.
  { files: ['src/figuras/modelo/*.js'], languageOptions: { globals: globals.browser }, rules: { 'no-unused-vars': 'off' } },
  { files: ['scripts/**/*.mjs', '*.js'], languageOptions: { globals: globals.node } },
);
