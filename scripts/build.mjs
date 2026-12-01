// ساخت client.js با قالب «lazy-CJS factory» که سیستم ماژول DeepSeek Harness انتظار دارد.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const result = await build({
  entryPoints: ['src/client/index.js'],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: 'es2022',
  minify: true,
  legalComments: 'none',
  external: ['react', 'react/jsx-runtime'],
  loader: { '.woff2': 'dataurl' },
})
const body = result.outputFiles[0].text
const out =
  `window.__ModuleLoader__.load({id:${JSON.stringify(pkg.name)},factory:require=>{var module={exports:{}};var exports=module.exports;${body}\nreturn module.exports}});\n`
writeFileSync(new URL('../client.js', import.meta.url), out)
console.log(`client.js: ${(out.length / 1024).toFixed(1)} KiB`)
