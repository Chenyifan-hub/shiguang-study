import { stripTypeScriptTypes } from 'node:module'
import {
  readFileSync,
  writeFileSync,
  cpSync,
  readdirSync,
  mkdirSync,
  existsSync,
} from 'node:fs'
const source = existsSync('web/index.html') ? 'web' : '../dist'
const model = existsSync('model.ts') ? 'model.ts' : '../model.ts'
const read = (p) => readFileSync(p, 'utf8')
const assets = {
  '/': ['text/html; charset=utf-8', read(source + '/index.html')],
}
for (const name of readdirSync(source + '/assets')) {
  const type = { js: 'text/javascript', svg: 'image/svg+xml', css: 'text/css' }[
    name.split('.').pop()
  ]
  if (type) assets['/assets/' + name] = [type, read(source + '/assets/' + name)]
}
const app =
  stripTypeScriptTypes(read(model)) +
  '\n' +
  stripTypeScriptTypes(read('backend.ts').replace(/^import .*$/gm, '')) +
  '\nconst assets=' +
  JSON.stringify(assets) +
  '\n' +
  read('handler.js')
mkdirSync('dist/server', { recursive: true })
writeFileSync('dist/server/index.js', app)
cpSync('drizzle', 'dist/drizzle', { recursive: true })
if (existsSync('.openai/hosting.json'))
  cpSync('.openai/hosting.json', 'dist/.openai/hosting.json')
