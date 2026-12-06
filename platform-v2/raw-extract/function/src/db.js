// Minimal Postgres access over Neon's HTTP SQL endpoint (same protocol the Neon serverless driver uses).
// No driver bundled: keeps every deployment small. DATABASE_URL is injected by Neon.
export async function sql(query, params = []) {
  const cs = process.env.DATABASE_URL;
  const host = new URL(cs).hostname;
  const res = await fetch('https://' + host + '/sql', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Neon-Connection-String': cs,
      'Neon-Raw-Text-Output': 'true',
    },
    body: JSON.stringify({ query, params }),
  });
  const txt = await res.text();
  if (!res.ok) throw new Error('SQL HTTP ' + res.status + ': ' + txt.slice(0, 300));
  return JSON.parse(txt).rows;
}
