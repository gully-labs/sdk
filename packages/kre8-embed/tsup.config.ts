import { defineConfig } from 'tsup'

const NEW = ['@kre8fun/embed', '@kre8fun/embed/define', '@kre8fun/embed/react', '@kre8fun/embed/client']

export default defineConfig([
  {
    entry: { index: 'src/index.ts', define: 'src/define.ts', react: 'src/react.tsx', client: 'src/client.ts' },
    format: ['esm', 'cjs'],
    dts: true,
    clean: true,
    sourcemap: false,
    target: 'es2020',
    treeshake: true,
    splitting: false,
    external: ['react', 'react/jsx-runtime', ...NEW],
  },
  {
    // the <script> file keeps its old address: dist/kre8-embed.global.js, with @kre8fun/embed bundled in
    entry: { 'kre8-embed': 'src/global.ts' },
    format: ['iife'],
    globalName: 'Kre8Embed',
    dts: false,
    clean: false,
    sourcemap: false,
    minify: true,
    target: 'es2020',
    noExternal: NEW,
    outExtension: () => ({ js: '.global.js' }),
  },
])
