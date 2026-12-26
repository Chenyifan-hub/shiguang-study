import { stripTypeScriptTypes } from 'node:module'
import {
  readFileSync,
  writeFileSync,
  cpSync,
  mkdirSync,
  existsSync,
} from 'node:fs'

const model = existsSync('model.ts') ? 'model.ts' : '../model.ts'
const read = (p) => readFileSync(p, 'utf8')
const app =
  stripTypeScriptTypes(read(model)) +
  '\n' +
  stripTypeScriptTypes(read('backend.ts').replace(/^import .*$/gm, '')) +
  '\n' +
  read('handler.js')
mkdirSync('dist/server', { recursive: true })
writeFileSync('dist/server/index.js', app)
cpSync('drizzle', 'dist/drizzle', { recursive: true })
if (existsSync('.openai/hosting.json'))
  cpSync('.openai/hosting.json', 'dist/.openai/hosting.json')
