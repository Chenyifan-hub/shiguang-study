// In the local build, the server manages a same-origin HttpOnly cookie.
export const apiBase = import.meta.env.VITE_API_BASE || ''
export function visitorHeaders(base: string = apiBase): Record<string, string> {
  if (!base) return {}
  const key = 'shiguang-study.visitor.v1'
  let id = localStorage.getItem(key)
  if (!id || !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)) {
    id = crypto.randomUUID()
    localStorage.setItem(key, id)
  }
  return { 'X-Visitor': id }
}
