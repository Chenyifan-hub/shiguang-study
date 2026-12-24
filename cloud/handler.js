export default {
  async fetch(req, env) {
    const path = new URL(req.url).pathname
    if (path.startsWith('/api/')) {
      try {
        return await api(req, env.DB)
      } catch (err) {
        console.error('Database request failed', err.message)
        return Response.json({ message: '服务暂不可用' }, { status: 500 })
      }
    }
    const asset = assets[path === '/index.html' ? '/' : path]
    if (!asset) return new Response('Not found', { status: 404 })
    return new Response(asset[1], {
      headers: {
        'Content-Type': asset[0],
        'X-Content-Type-Options': 'nosniff',
      },
    })
  },
}
