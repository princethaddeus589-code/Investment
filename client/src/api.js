import { auth } from "./firebase";
const API = (import.meta.env.VITE_API_URL || "http://localhost:4000").trim().replace(/\/+$/, "");

export async function api(path, options = {}) {
  const user = auth.currentUser;
  if (!user) throw new Error("Please sign in first.");
  const token = await user.getIdToken();
  let response;
  try {
    response = await fetch(`${API}${path}`, {
      ...options,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(options.headers || {}) },
    });
  } catch {
    throw new Error(`Cannot reach server: ${API} | This site: ${window.location.origin}`);
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
