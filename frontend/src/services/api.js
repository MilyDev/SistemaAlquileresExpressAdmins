import { apiFetch } from "./auth";

// Hace la petición y convierte los errores del backend en excepciones
export async function api(url, options) {
  const res = await apiFetch(url, options);
  const data = await res.json().catch(() => null);
  if (!res.ok || data === null) {
    throw new Error(data?.message || "No se pudo conectar con el servidor");
  }
  return data;
}

// Ignora mayúsculas y tildes al buscar y comparar
export const normalize = (text) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
