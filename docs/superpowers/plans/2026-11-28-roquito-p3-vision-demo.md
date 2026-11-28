# Roquito P3 — Visión y modo demo · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar la placa QR Roquito ID (J), los refugios y veterinarias aliadas (K), y el modo demo a prueba de fallos (spec §4) con la semilla de Tarija, el botón de reinicio y la caché de IA precalentada.

**Architecture:** Sobre P1 y P2. Roquito ID agrega el estado `home` a `pets` y una página pública por código, que expone datos solo a través de funciones `security definer`. Las organizaciones son perfiles con `account_type`. El modo demo es un script de semilla, una tabla `ai_cache` consultada por hash de imagen y una función `demo-reset` que solo puede usar el admin.

**Tech Stack:** Lo de P1 y P2. Para la semilla, un script Deno.

**Spec:** `docs/superpowers/specs/2026-11-28-roquito-hackathon-design.md` (§3 J, K y §4). **Requiere P1 y P2.**

## Global Constraints

- Todas las de P1 y P2.
- Las mascotas `home` no aparecen nunca en el feed, el mapa, el matching ni `pet_cards`. La página `/id/:code` muestra **solo** foto, nombre y especie; el teléfono del dueño **nunca** aparece en ella.
- Cualquier usuario logueado puede registrar una mascota `home`. Para pasarla a `lost` hace falta estar verificado (RLS). Si el usuario no lo está, "Se perdió" crea una solicitud de verificación con `urgent = true`.
- `id_code`: 6 caracteres del alfabeto `23456789ABCDEFGHJKMNPQRSTUVWXYZ` (sin caracteres que se confundan), único.
- Organizaciones: `account_type` toma `shelter` o `vet`, con las insignias "Refugio aliado" y "Veterinaria aliada". Las veterinarias aparecen en el mapa como **"Puntos seguros"**, con el pin violeta `#7C3AED`.
- `demo-reset` solo funciona con `DEMO_MODE=1` y para el admin.

## Review Focus

1. **Código QR inexistente o de una mascota que ya fue convertida o borrada.** La página muestra "Esta placa no está activa" y no rompe. Lo cubre el test de Task 1.
2. **Escaneos abusivos de la misma placa.** Como máximo 5 por IP cada 10 min; después responde 429 con un mensaje amable. Lo cubre el test de Task 1.
3. **"Se perdió" tocado dos veces.** No se crean dos publicaciones ni se mandan dos alertas: es la misma fila (la idempotencia de `alerted_at` viene de P1). Lo cubre el test de Task 2.
4. **`demo-reset` en producción sin `DEMO_MODE`, o llamado por alguien que no es admin.** Responde 403 y no borra nada. Lo cubre el test de Task 5.
5. **Una organización sin coordenadas.** Aparece en su página y en los filtros, pero no en el mapa de puntos seguros. Lo cubre el test de Task 3.

---

### Task 1: Roquito ID — registro, placa QR y página pública

**Files:**
- Create: `supabase/migrations/20261128000201_roquito_id.sql`, `supabase/tests/roquito_id.test.sql`, `supabase/functions/qr-found/{index,handler,handler_test}.ts`, `src/lib/idCode.ts`, `src/lib/idCode.test.ts`, `src/lib/tagRender.ts`, `app/my-animals.tsx`, `app/id/[code].tsx`, `app/qr-scan/[id].tsx`
- Modify: `app/(tabs)/profile.tsx`, `src/types.ts` (`PetStatus` suma `'home'`)

**Interfaces:**
- Produces (SQL):
  - `pets.status` suma `'home'`. `pets.id_code text unique`, asignado por un trigger `before insert` cuando el estado es `home`, con `generate_id_code()` y reintento si hay colisión.
  - RLS de `pets`: el select de `anon` y de los demás usuarios excluye `home`. Para insertar una `home` alcanza con `owner_id = auth.uid()`, sin exigir verificación. Para pasar de `home` a cualquier otro estado sí se exige estar verificado.
  - `pet_cards` excluye `home`.
  - `pet_by_code(code text) returns table(name text, species text, photo text)` (security definer, grant a `anon`). Para un código inexistente devuelve un conjunto vacío.
  - `qr_scans(id, pet_id → pets on delete cascade, lat, lng, finder_name, finder_phone, ip_hash, created_at)`, que solo lee el dueño.
  - `notifications.type` suma `'qr_scan'`.
- Produces (función): `POST qr-found`, body `{ code, lat?, lng?, finder_name?, finder_phone? }` (sin JWT).
  - Responde 404 si el código no existe y 429 con más de 5 escaneos por `ip_hash` en 10 min.
  - Inserta el escaneo y notifica al dueño con `type 'qr_scan'`: `¡Alguien encontró a {nombre}!` / `Escanearon su placa Roquito ID. Toca para contactar.`. La URL de la notificación es `/qr-scan/{id}`.
  - Responde `{ ok: true }`.
- Produces (TS):
  - `isValidIdCode(s: string): boolean`, con el alfabeto y el largo 6 de Global Constraints.
  - `renderTagPng(code: string, name: string): Promise<Blob>`: una placa redonda de 600×600 con el QR a `${APP_URL}/id/${code}`, el nombre y "Si me encuentras, escanéame".
  - `renderTagPdf(code, name): Promise<Blob>`: una hoja A4 con 6 etiquetas.
  - `listMyAnimals(): Promise<Pet[]>`, que devuelve las `home` propias.

- [ ] **Step 1: Tests que fallan:**
  - pgTAP:
    - Una mascota `home` no aparece en `pet_cards` ni para `anon` ni para otro usuario.
    - Un usuario **no verificado** puede insertar una `home`, y el trigger le asigna un `id_code` de 6 caracteres válidos.
    - Ese mismo usuario no puede hacer update a `lost`.
    - `pet_by_code('ZZZZZZ')` devuelve vacío.
    - `pet_by_code(code)` devuelve exactamente las columnas name, species y photo.
  - `qr-found`: un código válido da 200 y 1 notificación al dueño; un código inválido da 404; el sexto escaneo desde la misma IP da 429.
  - `idCode.test.ts`: `isValidIdCode('A2B3C4')` es true; `'A2B3C0'` es false (el 0 no está en el alfabeto); `'ABC'` es false.
- [ ] **Step 2:** `npm run db:reset && npm run db:test && npm run fn:test && npx jest src/lib/idCode`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - **"Mis mascotas"** en el Perfil: la lista de mascotas en casa, con un alta que reutiliza `PetForm` en modo `home` (sin estado ni ubicación, con fotos y la IA de P1 Task 9) y los botones "Descargar placa" y "Imprimir etiquetas".
  - `/id/[code]` es pública y sin login. Muestra la foto, el nombre y el botón grande **"Encontré a esta mascota"**, que pide la ubicación (opcional) y, sin sesión, un nombre y un teléfono opcionales. Al enviar muestra "¡Gracias! Avisamos a su familia." Para un código inválido muestra "Esta placa no está activa".
  - `/qr-scan/[id]` es para el dueño: el mapa con el punto del escaneo, y los botones Llamar y WhatsApp con el teléfono de quien encontró, si lo dejó.
- [ ] **Step 4:** Todo en PASS. Prueba manual: escanear el PNG con un celular abre `/id/…`.
- [ ] **Step 5: Commit** `feat(J): Roquito ID con placa QR y aviso por escaneo`

---

### Task 2: "Se perdió" en un toque

**Files:**
- Create: `src/components/LostNowSheet.tsx`, `src/components/LostNowSheet.test.tsx`
- Modify: `app/my-animals.tsx`, `src/api/pets.ts`, `supabase/functions/process-pet/handler_test.ts`

**Interfaces:**
- Consumes: `processPet`, `requestVerification({urgent:true})` (P2 Task 1), `updatePet`.
- Produces: `markLost(petId: string, p: { lat: number | null; lng: number | null; location_text: string }): Promise<'published' | 'needs_verification'>`. Si el usuario está verificado, hace update a `status:'lost'`, `lost_at: now`, la ubicación y `contact_phone` del perfil, llama a `processPet(petId)` y devuelve `'published'`. Si no está verificado, llama a `requestVerification({ urgent: true, notes: 'Mascota perdida: {nombre}' })` (si da 409 por una solicitud ya pendiente, lo trata como éxito) y devuelve `'needs_verification'`.

- [ ] **Step 1: Tests que fallan:**
  - `LostNowSheet.test.tsx` (API mockeada): con un usuario verificado, confirmar llama a `updatePet` con `status 'lost'` y después a `processPet`, y muestra "¡Publicado! Avisamos a tus vecinos." Con un usuario no verificado llama a `requestVerification` con `urgent: true` y muestra "Pedimos una verificación urgente; un admin la revisará en breve."
  - `process-pet`: una mascota que venía de `home`, con `ai_description` y embedding ya calculados, se procesa **sin** volver a llamar a `describePet` (el spy en 0) y da `alerted > 0`. Procesarla por segunda vez da `alerted: 0`.
- [ ] **Step 2:** `npx jest src/components/LostNowSheet && npm run fn:test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. Cada mascota de "Mis mascotas" tiene un botón rojo **"Se perdió"** que abre `LostNowSheet`, con la ubicación precargada desde el GPS, la ubicación escrita y "Confirmar". Al publicar, navega al detalle y ofrece "Crear afiche" (P2 Task 5).
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(J): convertir mascota en casa a perdida en un toque`

---

### Task 3: Refugios y veterinarias aliadas (feature K)

**Files:**
- Create: `supabase/migrations/20261128000202_orgs.sql`, `supabase/tests/orgs.test.sql`, `app/org/[id].tsx`, `src/api/orgs.ts`, `src/lib/orgs.test.ts`
- Modify: `app/verification.tsx`, `supabase/functions/request-verification/handler.ts` y su test, `supabase/functions/admin-decide/handler.ts`, `app/(tabs)/index.tsx`, `src/lib/mapPins.ts` y su test, `app/(tabs)/map.tsx`, `src/components/PetCard.tsx`

**Interfaces:**
- Produces (SQL):
  - En `profiles`: `+ account_type text not null default 'person' check in ('person','shelter','vet'), + org_name, org_address, org_hours, logo_url text, + org_lat, org_lng double precision`.
  - `verification_requests` suma `requested_account_type text check in ('person','shelter','vet') default 'person'`.
  - `account_type` lo cambia solo `admin-decide`, al aprobar.
  - `pet_cards` suma `owner_account_type` y `owner_org_name`.
  - La vista pública `orgs` devuelve id, account_type, org_name, org_address, org_hours, logo_url, org_lat y org_lng, solo para las organizaciones verificadas con `account_type` distinto de `person`.
- Produces (TS):
  - `listOrgs(type?: 'shelter' | 'vet'): Promise<Org[]>`.
  - `getOrg(id): Promise<Org & { adoptions: PetCard[] }>`.
  - `orgBadge(t: 'person'|'shelter'|'vet'): string | null`: devuelve `'Refugio aliado'`, `'Veterinaria aliada'` o `null`.
  - `Pin['kind']` suma `'safe_point'` y `PIN_COLOR.safe_point = '#7C3AED'`.
  - `orgsToSafePoints(orgs: Org[]): Pin[]`: solo veterinarias y solo con coordenadas.
  - `FeedFilter` suma `shelterId?: string`.

- [ ] **Step 1: Tests que fallan:**
  - pgTAP: un usuario no puede cambiarse el `account_type`. Una veterinaria verificada aparece en `orgs` y una sin verificar no.
  - `request-verification` con `requested_account_type 'shelter'` sin `org_name` da 422.
  - `admin-decide`: al aprobar, `account_type` pasa a `shelter`.
  - `orgs.test.ts`: `orgBadge('vet')` da `'Veterinaria aliada'`. `orgsToSafePoints` con un vet con coordenadas, un vet sin coordenadas y un refugio con coordenadas devuelve 1 pin de `kind 'safe_point'`.
- [ ] **Step 2:** `npm run db:test && npm run fn:test && npx jest src/lib/orgs src/lib/mapPins`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - `verification.tsx` pregunta "¿Eres un refugio o una veterinaria?" y muestra los campos de la organización (nombre, dirección, horario, logo y ubicación en el mapa).
  - `PetCard` y el detalle muestran la insignia de la organización.
  - `/org/[id]` tiene el logo, los datos, un botón "Cómo llegar" (`mapsUrl`) y la grilla de mascotas en adopción.
  - En Inicio, al elegir el chip "Adopción" aparece una fila de refugios que filtra por `shelterId`.
  - El mapa muestra el filtro "Puntos seguros", con los pines violetas, y la tarjeta "Puedes dejar o escanear una mascota encontrada aquí".
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(K): refugios y veterinarias aliadas, puntos seguros`

---

### Task 4: Caché de IA y semilla de Tarija

**Files:**
- Create: `supabase/migrations/20261128000203_demo.sql`, `supabase/functions/_shared/ai_cache.ts`, `supabase/functions/_shared/ai_cache_test.ts`, `scripts/seed-demo.ts`, `scripts/demo-data.json`, `demo-assets/*.jpg` (fotos propias o con licencia libre, ~35), `demo-assets/LICENSES.md`
- Modify: `supabase/functions/_shared/ai.ts` (`createAiClient` envuelve con la caché)

**Interfaces:**
- Produces (SQL):
  - `ai_cache(image_sha256 text pk, description jsonb not null, created_at)`, que solo usa `service_role`.
  - `demo_seed_ids(table_name text, row_id uuid, snapshot jsonb, pk(table_name,row_id))`, que marca qué filas pertenecen a la semilla. `snapshot` guarda los `status` y `moderation_status` originales de los pets.
- Produces (Deno): `withCache(ai: AiClient, db: SupabaseClient): AiClient`. `describePet` busca la caché por el SHA-256 de la **primera** imagen; si la encuentra devuelve lo guardado y, si no, llama a la IA y guarda el resultado. Los demás métodos pasan sin cambios.
- Produces (script): `deno run -A scripts/seed-demo.ts --target local|prod`, idempotente. A partir de `demo-data.json`:
  - Usuarios: dueña, vecino y admin, verificados, con `home_lat` y `home_lng` a menos de 1 km entre sí en El Molino, y radio de 3 km.
  - 30 publicaciones repartidas entre El Molino, San Roque, Mercado Campesino, Las Panosas, Senac y San Gerónimo: 12 perdidas, 8 encontradas y 10 en adopción, más 14 resueltas en el pasado (10 reunidas y 4 adoptadas), 3 de ellas con historia.
  - 6 avistamientos, 2 refugios con mascotas en adopción y 3 veterinarias con coordenadas.
  - Sube las fotos, calcula los descriptores y los embeddings con la IA configurada (real en prod, mock en local) y **precalienta `ai_cache`** con `demo-assets/roquito-1.jpg` y `roquito-2.jpg`, las dos fotos que se usan en vivo.
  - Registra todo en `demo_seed_ids`.

- [ ] **Step 1: Tests que fallan:** `ai_cache_test.ts`. La primera llamada con la imagen X llama a la IA una vez (spy) y guarda la fila; la segunda devuelve lo mismo sin llamar a la IA; con otra imagen sí la llama.
- [ ] **Step 2:** `npm run fn:test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar la migración, `withCache` y el script.
- [ ] **Step 4:** `npm run fn:test` en PASS. Después, `npm run db:reset && deno run -A scripts/seed-demo.ts --target local`: el feed muestra 30 publicaciones activas, `/impacto` muestra `10` reunidas, el mapa tiene pines repartidos por los barrios y correr el script dos veces no duplica nada.
- [ ] **Step 5: Commit** `feat(demo): caché de IA y semilla realista de Tarija`

---

### Task 5: "Reiniciar demo" y ensayo del guion

**Files:**
- Create: `supabase/functions/demo-reset/{index,handler,handler_test}.ts`, `docs/demo-checklist.md`, `e2e/demo.prod.spec.ts`
- Modify: `app/admin.tsx`

**Interfaces:**
- Produces (función): `POST demo-reset` (exige `is_admin()` y `DEMO_MODE=1`; si no, responde 403).
  - Borra todo lo que **no** está en `demo_seed_ids`: pets, matches, sightings, notifications, qr_scans, reports, verification_requests y los archivos de `pet-photos/finders/`.
  - Restaura cada pet de la semilla desde `demo_seed_ids.snapshot`, con `alerted_at = null`.
  - Responde `{ deleted: number; restored: number }`.
- Produces (UI): en `/admin`, si `EXPO_PUBLIC_DEMO_MODE=1`, aparece el botón **"Reiniciar demo"** con confirmación en un modal propio y un toast con el resultado.

- [ ] **Step 1: Tests que fallan** (`handler_test.ts`):
  - Un no admin recibe 403. Sin `DEMO_MODE`, un admin también recibe 403 y no se borra nada.
  - Con la semilla, más 1 pet, 1 match, 2 notificaciones creadas y 1 pet de la semilla resuelto, responde 200: el pet nuevo desaparece y el pet de la semilla vuelve a `lost` con `alerted_at` null. Llamarlo dos veces da `deleted: 0` la segunda vez.
- [ ] **Step 2:** `npm run fn:test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar la función y el botón. Escribir `docs/demo-checklist.md`:
  - Antes de la demo: cargar los dos celulares, iniciar sesión con dueña y vecino, instalar la PWA y aceptar las notificaciones, apagar el ahorro de batería, ajustar el brillo al máximo, tener listo el hotspot de respaldo y el video de respaldo grabado.
  - El guion §1.1 paso por paso, con quién toca qué.
  - Un plan B por cada paso (si falla el push, se muestra la campana en el proyector).
  - Un minuto de pitch: problema, demo, impacto y visión con J y K.
- [ ] **Step 4:** `npm run fn:test` en PASS. Después, `e2e/demo.prod.spec.ts`: el mismo guion que P1 Task 16, contra producción con la IA real. Se ejecuta con `BASE_URL=<prod> npx playwright test e2e/demo.prod.spec.ts` y pasa dos veces seguidas, con un "Reiniciar demo" en medio.
- [ ] **Step 5: Commit** `feat(demo): reinicio de demo, checklist y ensayo E2E en prod`
