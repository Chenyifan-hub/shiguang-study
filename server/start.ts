import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { readFileSync, mkdirSync } from 'node:fs'
import { extname } from 'node:path'
import { openStore, Problem } from './core.ts'
mkdirSync('data', { recursive: true })
const store = openStore(process.env.DB_FILE || 'data/study.db', process.env.DEMO !== '0')
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
}
const port = Number(process.env.PORT || 4317)
createServer(async (req, res) => {
  const path = req.url!.split('?')[0]
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (!path.startsWith('/api/')) {
    const file = path === '/' ? '/index.html' : path
    if (/^\/(index\.html|assets\/[\w.-]+)$/.test(file)) {
      try {
        const data = readFileSync('dist' + file)
        res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream')
        res.end(data)
        return
      } catch {}
    }
    res.writeHead(404).end('Not found')
    return
  }
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  try {
    const owner = req.headers.cookie?.match(/(?:^|; *)sg=([a-f0-9-]{36})(?:;|$)/)?.[1]
    const user = owner || randomUUID()
    if (!owner)
      res.setHeader(
        'Set-Cookie',
        'sg=' +
          user +
          '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000' +
          (process.env.SECURE === '1' ? '; Secure' : ''),
      )
    if (req.method === 'GET' && path === '/api/state') {
      res.end(JSON.stringify(store.read(user)))
      return
    }
    if (!owner || req.headers['x-study'] !== '1') throw new Problem(403, '请刷新页面获取访客身份')
    if (req.method === 'POST' && path === '/api/bookings') {
      let body = ''
      for await (const chunk of req) {
        body += chunk
        if (body.length > 2048) throw new Problem(413, '请求过长')
      }
      let input
      try {
        input = JSON.parse(body)
      } catch {
        throw new Problem(400, '请求格式有误')
      }
      const result = store.book(user, input)
      res.writeHead(201).end(JSON.stringify(result))
      return
    }
    if (req.method === 'DELETE' && /^\/api\/bookings\/\d+$/.test(path)) {
      res.end(JSON.stringify(store.cancel(user, Number(path.split('/').pop()))))
      return
    }
    throw new Problem(404, '接口不存在')
  } catch (err) {
    const error = err instanceof Problem ? err : new Problem(500, '服务暂不可用')
    if (error.status === 500) console.error(err)
    res.writeHead(error.status).end(JSON.stringify({ message: error.message }))
  }
}).listen(port, process.env.HOST || '127.0.0.1', () => console.log('Shiguang http://127.0.0.1:' + port))
