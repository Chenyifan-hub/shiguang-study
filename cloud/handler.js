export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname
    if (path.startsWith('/api/')) {
      const origin = req.headers.get('Origin')
      const pages = origin === 'https://chenyifan-hub.github.io'
      if (origin && !pages && origin !== new URL(req.url).origin)
        return new Response(null, { status: 403 })
      const cors = {
        'Access-Control-Allow-Origin': 'https://chenyifan-hub.github.io',
        'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Study, X-Visitor',
        'Access-Control-Max-Age': '3600',
        Vary: 'Origin',
      }
      if (req.method === 'OPTIONS')
        return new Response(null, { status: 204, headers: cors })
      let result
      try {
        result = await api(req, env.DB)
      } catch (err) {
        console.error('Database request failed', err.message)
        result = Response.json({ message: '服务暂不可用' }, { status: 500 })
      }
      if (pages)
        for (const [key, value] of Object.entries(cors))
          result.headers.set(key, value)
      return result
    }
    if (path === '/' || path === '/index.html') {
      return Response.redirect(
        'https://chenyifan-hub.github.io/shiguang-study/',
        302,
      )
    }
    return new Response('Not found', { status: 404 })
  },
}
