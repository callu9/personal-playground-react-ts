// vue-tsc is hoisted next to the root TypeScript 7, which has no JS compiler API.
// Run it with this package's TypeScript 6 instead (reads tsconfig.json in this folder).
require('vue-tsc').run(require.resolve('typescript/lib/tsc'))
