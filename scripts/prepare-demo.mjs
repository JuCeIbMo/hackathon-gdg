// Prepara los datos demo tras `npm run db:reset`: genera descripción IA y embedding
// de las mascotas semilla (perdidas/encontradas) para que «Buscar con IA» las encuentre.
// No dispara alertas vecinales: marca alerted_at antes de procesar.
// Uso: npm run demo:prepare   (requiere `npm run fn:serve` corriendo)
import { execSync } from 'node:child_process';

const env = Object.fromEntries(
  execSync('npx supabase status -o env', { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.match(/^(\w+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const url = env.API_URL;
const key = env.SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('No pude leer API_URL / SERVICE_ROLE_KEY de `supabase status`');
const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

const res = await fetch(`${url}/rest/v1/pets?select=id,name,status,photos&status=in.(lost,found)`, { headers: h });
const pets = await res.json();

for (const p of pets) {
  if (!p.photos?.length) continue;
  await fetch(`${url}/rest/v1/pets?id=eq.${p.id}&alerted_at=is.null`, {
    method: 'PATCH', headers: h, body: JSON.stringify({ alerted_at: new Date().toISOString() }),
  });
  const r = await fetch(`${url}/functions/v1/process-pet`, { method: 'POST', headers: h, body: JSON.stringify({ pet_id: p.id }) });
  console.log(`${p.name} (${p.status}): ${r.status} ${await r.text()}`);
}

const check = await fetch(`${url}/rest/v1/pets?select=name,embedding&status=in.(lost,found)`, { headers: h });
const rows = await check.json();
console.log(`Con embedding: ${rows.filter((r) => r.embedding).length}/${rows.length}`);
