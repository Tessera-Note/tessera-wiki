import { globSync, mkdirSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { build } from 'esbuild'

const fileNames = globSync('dist/**/*.js')
await build({
  entryPoints: fileNames,
  outbase: 'dist',
  outdir: 'dist/cjs',
  format: 'cjs',
  platform: 'node',
  target: 'node22',
  legalComments: 'inline',
})
for (const file of globSync('dist/**/*.d.ts', { exclude: ['dist/cjs/**'] })) {
  const target = join('dist', 'cjs', relative('dist', file))
  mkdirSync(dirname(target), { recursive: true })
  copyFileSync(file, target)
}
writeFileSync('dist/cjs/package.json', JSON.stringify({ type: 'commonjs' }))
