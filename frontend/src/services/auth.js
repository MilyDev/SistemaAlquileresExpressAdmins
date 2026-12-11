const TOKEN_KEY = 'token'

export const logout = () => localStorage.removeItem(TOKEN_KEY)

// Devuelve el usuario si hay un token guardado y no ha expirado.
// Solo sirve para la interfaz: quien valida el token es el backend.
export function getSession() {
  const token = localStorage.getItem(TOKEN_KEY)
  const API_URL = import.meta.env.VITE_API_URL || ''
  if (!token) return null
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
    const { username, exp } = JSON.parse(new TextDecoder().decode(bytes))
    if (exp * 1000 > Date.now()) return { username }
  } catch {
    // token dañado
  }
  logout()
  return null
}

async function request(url, options) {
  try {
return await fetch(`${API_URL}${url}`, options)
  } catch {
    throw new Error('No se pudo conectar con el servidor')
  }
}

export async function loginRequest({ username, password }) {
  const res = await request('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
  const data = await res.json().catch(() => null)

  if (!res.ok) throw new Error(data?.message || 'No se pudo iniciar sesión')
  if (!data?.token) throw new Error('Respuesta inválida del servidor')

  localStorage.setItem(TOKEN_KEY, data.token)
  return data
}

// Úsala para las rutas protegidas: apiFetch('/api/products')
export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers)
  headers.set('Authorization', `Bearer ${localStorage.getItem(TOKEN_KEY)}`)
  if (typeof options.body === 'string') headers.set('Content-Type', 'application/json')

  const res = await request(url, { ...options, headers })

  if (res.status === 401) {
    logout()
    window.location.reload() // vuelve al login
  }
  return res
}
