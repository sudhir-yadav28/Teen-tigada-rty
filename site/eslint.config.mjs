// ESLint flat config for the dashboard script. No dependencies beyond eslint itself.
// Run:  npx eslint --config dashboard/eslint.config.mjs dashboard/app.js
const browser = {
  window: 'readonly', document: 'readonly', location: 'readonly', history: 'readonly', URL: 'readonly', URLSearchParams: 'readonly',
  Promise: 'readonly', performance: 'readonly', requestAnimationFrame: 'readonly', cancelAnimationFrame: 'readonly',
  setInterval: 'readonly', clearInterval: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly',
  innerWidth: 'readonly', innerHeight: 'readonly', matchMedia: 'readonly', getComputedStyle: 'readonly', DOMParser: 'readonly', Image: 'readonly', navigator: 'readonly', VideoFrame: 'readonly', ImageBitmap: 'readonly', OffscreenCanvas: 'readonly', MediaRecorder: 'readonly', MusicTempo: 'readonly', Mp4Muxer: 'readonly', VideoEncoder: 'readonly', ColorThief: 'readonly', module: 'writable', Blob: 'readonly', console: 'readonly', Math: 'readonly',
};
export default [{
  files: ['dashboard/**/*.js', '*.js'],
  languageOptions: { ecmaVersion: 2022, sourceType: 'script', globals: browser },
  rules: {
    'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none' }], 'no-redeclare': 'error', 'no-dupe-keys': 'error',
    'no-unreachable': 'error', 'no-empty': ['warn', { allowEmptyCatch: true }], 'eqeqeq': ['warn', 'always', { null: 'ignore' }],
    'no-implicit-globals': 'error', 'no-var': 'off', 'no-eval': 'error', 'no-new-func': 'error', 'no-implied-eval': 'error',
    'no-shadow': 'warn', 'no-use-before-define': ['warn', { functions: false }], 'no-inner-declarations': 'off', 'curly': ['warn', 'multi-line'],
  },
}];
