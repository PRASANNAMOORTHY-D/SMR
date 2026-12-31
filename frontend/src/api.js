
export const API_URL = import.meta.env.VITE_API_URL;

export async function api(path, body) {
  const r = await fetch(`${API_URL}/api/${path}`, {
    credentials: 'include',
    ...(body && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })
  });

  const data = await r.json().catch(() => ({}));

  if (!r.ok) throw new Error(data.error || 'Server is not reachable');

  return data;
}
