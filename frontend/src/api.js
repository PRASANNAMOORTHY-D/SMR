export async function api(path, body) {
  const r = await fetch(`/api/${path}`, {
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