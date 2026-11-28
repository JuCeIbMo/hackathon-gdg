# Roquito P1 — Núcleo de la demo · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir Roquito desde cero hasta que el guion de reencuentro (spec §1.1, pasos 1–5) funcione de punta a punta: publicar con IA, alerta vecinal, avistamiento, match con IA, notificación al dueño y WhatsApp.

**Architecture:** App Expo (expo-router, TypeScript) con salida **web/PWA** como objetivo principal, desplegada en Vercel. Supabase aporta Auth, Postgres (con pgvector), Storage y Realtime. Toda la IA corre en Edge Functions (Deno), que llaman a Gemini por REST con salida JSON estructurada. Hay un modo `AI_MOCK=1`, determinista, para los tests y el E2E. El cliente escribe en las tablas con RLS y, después de guardar una mascota, llama a la función idempotente `process-pet`. Los avistamientos y el aviso al dueño pasan por funciones, porque admiten usuarios anónimos o limitación de frecuencia.

**Tech Stack:** Expo SDK actual + expo-router, React Native Web, TypeScript, @tanstack/react-query, react-hook-form + zod, expo-image-picker, expo-image-manipulator, @supabase/supabase-js v2, Supabase CLI (devDependency `supabase`, stack local en Docker), pgvector, pgTAP, Deno (Edge Functions), Gemini REST API, web-push (VAPID), Google Maps JS (`@vis.gl/react-google-maps` + `@googlemaps/markerclusterer`), Jest (`jest-expo`) + React Native Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-28-roquito-hackathon-design.md` (más la spec base `~/Descargas/roquito-spec.md` para las pantallas originales §4).

## Global Constraints

- Ninguna key de Gemini en el cliente: en `app/` y `src/` no puede aparecer `GEMINI` ni `generativelanguage`. Toda llamada a la IA pasa por Edge Functions.
- La IA nunca bloquea: si una función de IA falla, el flujo manual sigue funcionando (publicar, buscar).
- Solo los usuarios con `verification_status = 'verified'` crean, editan o borran publicaciones, y lo hace cumplir **RLS**, no solo la interfaz.
- Matching: umbral `score >= 70`; ventana de 90 días; misma especie; top 10 por embedding y después reranking de Gemini; "Buscar con IA" muestra **hasta 3** resultados.
- Alerta vecinal: radios permitidos 1, 3 y 5 km, con 3 por defecto; `alerts_enabled` es true por defecto; nunca se notifica al dueño de la publicación.
- Fotos: hasta 4 por publicación (la primera es la portada), lado mayor de 1280 px, JPEG con calidad 0.8. La foto es opcional; sin foto no hay IA.
- Navegación inferior: **Inicio · Mapa · Favoritos · Perfil**.
- Colores de los pines: perdida en rojo `#DC2626`, encontrada en verde `#16A34A`, adopción en azul `#2563EB`, avistamiento en amarillo `#EAB308`.
- Color primario de la marca: naranja `#F26B1D`. Toda la interfaz va en español (Bolivia), con fechas relativas ("hace 2 h").
- Embeddings de 768 dimensiones (`outputDimensionality: 768`).
- Modelos de Gemini por variable de entorno: `GEMINI_MODEL` (por defecto `gemini-2.5-flash`) y `GEMINI_EMBED_MODEL` (por defecto `gemini-embedding-001`). Antes de desplegar hay que verificar que sigan siendo los nombres vigentes.
- Textos fijos de las notificaciones:
  - Alerta vecinal: `🚨 Se perdió {nombre}, {especie} {color}, a {distancia} de ti`.
  - Avistamiento: `Alguien vio a {nombre}`.
  - Aviso de encontrado: `¡Encontraron a {nombre}!`.
- Formato de distancia: menos de 1 km se redondea a 100 m (`800 m`); desde 1 km, un decimal con coma (`2,3 km`).
- Desviación de la spec §6, deliberada: el disparador de `process-pet` lo invoca el cliente después de guardar, en lugar de un webhook de la base. La función es idempotente.

## Review Focus

1. **Publicación sin coordenadas** (solo ubicación escrita). Debe quedar fuera del mapa, no disparar la alerta vecinal e ir al final del orden "Más cercanas", sin romper nada. Lo cubren los tests de Task 13 (`profiles_within_radius` no se llama) y de Task 15 (`sortByDistance`).
2. **Foto que no es de una mascota, o la IA caída o en timeout.** `describe` devuelve error o `species: 'other'`: el formulario sigue editable, y la búsqueda devuelve una lista vacía con el texto "No encontramos coincidencias". Lo cubren los tests de Task 8 (error → 502 y el formulario no se bloquea) y de Task 12.
3. **El mismo usuario tiene la perdida y la encontrada, o se edita dos veces la misma publicación.** No hay match consigo mismo ni matches o notificaciones duplicadas. Lo cubren los tests de Task 11 (owner excluido, idempotencia por `unique`).
4. **Teléfonos bolivianos en cualquier formato** (`7xxxxxxx`, `+591 7xx xx xxx`, `591-6…`). El enlace `wa.me` siempre queda como `5917xxxxxxx`; uno inválido falla la validación del formulario y oculta el botón de WhatsApp. Lo cubre el test de Task 4.
5. **Push denegado, o iOS sin la PWA instalada.** La notificación igual aparece en el centro de notificaciones, en tiempo real. Lo cubren los tests de Task 10 (`notify` inserta la fila aunque el envío push falle).

---

## Estructura de archivos

```
app/                                   # rutas expo-router
  _layout.tsx                          # providers (QueryClient, Auth), registro del service worker
  (tabs)/_layout.tsx                   # Inicio · Mapa · Favoritos · Perfil
  (tabs)/index.tsx                     # feed
  (tabs)/map.tsx                       # mapa en vivo
  (tabs)/favorites.tsx
  (tabs)/profile.tsx
  login.tsx
  pet/[id].tsx                         # detalle
  create-pet.tsx                       # crear (photo-first con IA)
  edit-pet/[id].tsx
  my-pets.tsx                          # Mis publicaciones
  ai-match.tsx                         # Buscar con IA
  match/[id].tsx                       # pantalla de match
  notifications.tsx
src/
  types.ts                             # tipos de dominio compartidos
  theme.ts                             # colores y espaciados
  lib/constants.ts  lib/labels.ts  lib/geo.ts  lib/contact.ts
  lib/petForm.ts  lib/photos.ts  lib/feed.ts  lib/time.ts
  api/supabase.ts  api/pets.ts  api/favorites.ts  api/profile.ts
  api/ai.ts  api/notifications.ts  api/matches.ts  api/sightings.ts  api/push.ts
  auth/AuthProvider.tsx
  state/aiDraft.ts                     # descriptor + foto pendientes entre pantallas
  components/  PetCard.tsx  StatusChips.tsx  PetForm.tsx  PhotoPicker.tsx
               NotificationBell.tsx  PetMap.tsx  SightingTrail.tsx  ResolveDialog.tsx
public/manifest.json  public/sw.js  public/icons/*
supabase/
  config.toml
  migrations/20261128000001_core.sql
  migrations/20261128000002_notifications.sql
  migrations/20261128000003_ai_matching.sql
  migrations/20261128000004_alerts.sql
  migrations/20261128000005_sightings.sql
  seed.sql                             # usuarios dev verificados
  tests/*.test.sql                     # pgTAP
  functions/_shared/{types,constants,ai,ai_mock,gemini,images,notify,clients,http}.ts
  functions/ai-describe-pet/index.ts + handler.ts + handler_test.ts
  functions/process-pet/…  functions/ai-match/…  functions/report-found/…
  functions/report-sighting/…  functions/push-subscribe/…
e2e/demo.spec.ts                       # guion §1.1 con AI_MOCK
```

Convención para las Edge Functions: `handler.ts` exporta `handle(req: Request, deps: Deps): Promise<Response>`, y `index.ts` solo arma `deps` reales y llama a `Deno.serve`. En los tests se inyectan un `AiClient` mock y clientes de Supabase apuntando al stack local.

---

### Task 1: Scaffold del proyecto

**Files:**
- Create: `package.json`, `app.json`, `tsconfig.json`, `jest.config.js`, `.env.example`, `.gitignore`, `src/lib/constants.ts`, `src/theme.ts`, `src/lib/constants.test.ts`, `supabase/config.toml`, `README.md` (sección Desarrollo)

**Interfaces:**
- Produces: las constantes de `src/lib/constants.ts`: `MATCH_THRESHOLD = 70`, `MATCH_WINDOW_DAYS = 90`, `CANDIDATES_K = 10`, `SEARCH_RESULTS = 3`, `MAX_PHOTOS = 4`, `PHOTO_MAX_SIDE = 1280`, `PHOTO_QUALITY = 0.8`, `ALERT_RADII = [1, 3, 5] as const`, `DEFAULT_ALERT_RADIUS = 3`, `TARIJA_CENTER = { lat: -21.5355, lng: -64.7296 }`. Y `theme.colors` con `primary: '#F26B1D'`, `lost: '#DC2626'`, `found: '#16A34A'`, `adoption: '#2563EB'`, `sighting: '#EAB308'`, `resolved: '#6B7280'`.
- Scripts npm: `test` (jest), `db:start` (`supabase start`), `db:reset` (`supabase db reset`), `db:test` (`supabase test db`), `fn:serve` (`supabase functions serve --env-file supabase/.env.local`), `fn:test` (`deno test -A supabase/functions`), `web` (`expo start --web`), `build:web` (`expo export -p web`), `e2e` (`playwright test`).

- [ ] **Step 1:** Crear la app con `npx create-expo-app@latest . --template default` (expo-router + TS) y quitar las pantallas de ejemplo. Instalar `@supabase/supabase-js @tanstack/react-query react-hook-form zod @hookform/resolvers expo-image-picker expo-image-manipulator expo-location`, y como devDependencies `jest-expo @testing-library/react-native supabase @playwright/test`. Correr `npx supabase init`.
- [ ] **Step 2: Test que falla** en `src/lib/constants.test.ts`:
```ts
import * as C from './constants';
test('constantes de la spec', () => {
  expect(C.MATCH_THRESHOLD).toBe(70);
  expect(C.SEARCH_RESULTS).toBe(3);
  expect(C.ALERT_RADII).toEqual([1, 3, 5]);
  expect(C.DEFAULT_ALERT_RADIUS).toBe(3);
  expect(C.MAX_PHOTOS).toBe(4);
  expect(C.PHOTO_MAX_SIDE).toBe(1280);
});
```
- [ ] **Step 3:** `npx jest src/lib/constants.test.ts`. Esperado: FAIL (módulo no existe).
- [ ] **Step 4:** Crear `constants.ts` y `theme.ts` con los valores de Interfaces. En `.env.example` van `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, `EXPO_PUBLIC_VAPID_PUBLIC_KEY` y, para las funciones en `supabase/.env.local`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_EMBED_MODEL`, `AI_MOCK`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `APP_URL`. En `app.json`: `web.output = "single"`, `name = "Roquito"`, `primaryColor = "#F26B1D"`.
- [ ] **Step 5:** `npm test` da PASS y `npm run db:start` levanta el stack local (imprime la API URL y la anon key).
- [ ] **Step 6: Commit** `chore: scaffold Expo + Supabase + Jest`

---

### Task 2: Esquema base, RLS y storage

**Files:**
- Create: `supabase/migrations/20261128000001_core.sql`, `supabase/seed.sql`, `supabase/tests/core_rls.test.sql`, `src/types.ts`

**Interfaces:**
- Produces (SQL):
  - `profiles(id uuid pk → auth.users, name text, email text, phone text, city text default 'Tarija', verification_status text check in ('none','pending','verified','rejected') default 'none', created_at)`.
  - `pets(id uuid pk, owner_id uuid → profiles, name text not null, species text check in ('dog','cat','other') not null, breed, age, gender check in ('male','female','unknown'), size check in ('small','medium','large'), status text check in ('adoption','lost','found','resolved') not null, description text not null, location_text text not null, lat double precision, lng double precision, photos text[] not null default '{}' check (cardinality(photos) <= 4), contact_phone text not null, contact_phone2, contact_email, instagram, facebook, resolution_type text check in ('reunited_roquito','reunited_other','adopted','other'), resolved_at timestamptz, lost_at timestamptz, created_at, updated_at)`.
  - `favorites(user_id, pet_id, created_at, pk(user_id, pet_id))`.
  - `function distance_km(lat1, lng1, lat2, lng2) returns double precision` (haversine, immutable).
  - La vista `pet_cards` (`security_invoker = false`): `pets.*` + `owner_name`, `owner_verified bool`, `cover_url = photos[1]`, con grant de select a `anon` y `authenticated`.
  - El trigger `on_auth_user_created`, que inserta en profiles con `name = raw_user_meta_data->>'name'`.
  - El bucket público `pet-photos`, cuyo path debe empezar por `{auth.uid()}/`.
- Produces (TS, `src/types.ts`): `PetStatus`, `Species`, `Gender`, `Size`, `ResolutionType`, `Pet`, `PetCard = Pet & { owner_name: string; owner_verified: boolean; cover_url: string | null }`, `Profile`, `AiDescription` (forma exacta de la spec §3.A), `LatLng = { lat: number; lng: number }`.

- [ ] **Step 1: Test pgTAP que falla** en `supabase/tests/core_rls.test.sql`. Crea dos usuarios en `auth.users` (`verified_user` y `unverified_user`) y marca `verified` al primero. Para simular cada usuario hace `set local role authenticated` y `set_config('request.jwt.claims', '{"sub":"<uid>","role":"authenticated"}', true)`. Asserts:
  - `lives_ok`: el verificado inserta en `pets` con `owner_id` igual a su uid.
  - `throws_ok`: el no verificado inserta, con error `42501` / "row-level security".
  - `throws_ok`: el verificado inserta con `owner_id` de otro usuario.
  - `is(count)`: como `anon`, `select count(*) from pet_cards` es mayor que 0.
  - `is_empty`: el no verificado consulta favoritos ajenos.
  - `results_eq`: `distance_km(-21.5355,-64.7296,-21.5355,-64.7296) = 0`, y `round(distance_km(-21.5355,-64.7296,-21.5445,-64.7296)) = 1`.
- [ ] **Step 2:** `npm run db:reset && npm run db:test`. Esperado: FAIL (las tablas no existen).
- [ ] **Step 3:** Escribir la migración con las tablas, los checks, RLS y `distance_km`:
  - `pets`: select para `anon` y `authenticated`; insert, update y delete con `owner_id = auth.uid() and exists(select 1 from profiles p where p.id = auth.uid() and p.verification_status = 'verified')`.
  - `profiles`: cada usuario selecciona y actualiza solo su propia fila, y nunca puede tocar `verification_status` (lo valida un trigger `before update` que compara `old`/`new` cuando `auth.role() <> 'service_role'`).
  - `favorites`: todo sobre las filas propias.
  - Además, la vista, el trigger de auth y el bucket con sus policies.
  - En `seed.sql` van tres usuarios dev verificados con contraseña `roquito123`: `duena@roquito.dev`, `vecino@roquito.dev` y `admin@roquito.dev`.
- [ ] **Step 4:** `npm run db:reset && npm run db:test`. Esperado: PASS.
- [ ] **Step 5:** Escribir `src/types.ts` con los tipos de Interfaces, en espejo del SQL.
- [ ] **Step 6: Commit** `feat(db): esquema base, RLS y storage`

---

### Task 3: Cliente Supabase y autenticación

**Files:**
- Create: `src/api/supabase.ts`, `src/auth/AuthProvider.tsx`, `src/auth/AuthProvider.test.tsx`, `app/_layout.tsx`, `app/login.tsx`, `src/api/profile.ts`

**Interfaces:**
- Produces: `supabase` (cliente que toma `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY` y persiste la sesión en localStorage en web); `useAuth(): { session: Session | null; profile: Profile | null; loading: boolean; signIn(email, password): Promise<void>; signUp(name, email, password): Promise<void>; signInWithGoogle(): Promise<void>; signOut(): Promise<void>; refreshProfile(): Promise<void> }`; `requireAuth(router, session): boolean`, que redirige a `/login?next=<ruta>` y devuelve false si no hay sesión; `getMyProfile(): Promise<Profile>`; `updateMyProfile(patch: Partial<Pick<Profile,'name'|'phone'|'city'>>): Promise<Profile>`.

- [ ] **Step 1: Test que falla** `AuthProvider.test.tsx` (con `supabase.auth` mockeado):
  - `useAuth().session` arranca en null y `loading` en true.
  - Después de `onAuthStateChange('SIGNED_IN', session)`, `session` deja de ser null y se llama a `getMyProfile`.
  - `requireAuth` con `session=null` llama a `router.push('/login?next=%2Fcreate-pet')` y devuelve false.
- [ ] **Step 2:** `npx jest src/auth`. Esperado: FAIL.
- [ ] **Step 3:** Implementar el provider y `requireAuth`. `app/_layout.tsx` envuelve la app en `QueryClientProvider` y `AuthProvider`. `login.tsx` tiene dos pestañas, "Entrar" y "Crear cuenta" (nombre, email, contraseña de mínimo 6 caracteres), más un botón "Continuar con Google". Al terminar navega a `next` o a `/`. En `config.toml` se habilita `[auth.external.google]` con `env(GOOGLE_CLIENT_ID)` y `env(GOOGLE_SECRET)`.
- [ ] **Step 4:** `npx jest src/auth`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(auth): login email/Google y AuthProvider`

---

### Task 4: Utilidades de dominio (contacto, geo, etiquetas, tiempo)

**Files:**
- Create: `src/lib/contact.ts`, `src/lib/geo.ts`, `src/lib/labels.ts`, `src/lib/time.ts`, más los `*.test.ts` de cada uno

**Interfaces:**
- Produces:
  - `normalizeBoPhone(input: string): string | null`: devuelve `'591' + 8 dígitos` que empiecen por 6 o 7, o null.
  - `whatsappUrl(phone: string, message: string): string | null`: devuelve `https://wa.me/<normalizado>?text=<encodeURIComponent>`.
  - `petContactMessage(petName: string): string`: devuelve `Hola, vi la publicación de ${petName} en Roquito 🐾`.
  - `mapsUrl(lat: number, lng: number): string`: devuelve `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`.
  - `distanceKm(a: LatLng, b: LatLng): number`.
  - `formatDistance(km: number): string`.
  - `sortByDistance<T extends { lat: number | null; lng: number | null }>(items: T[], origin: LatLng): T[]`: los elementos sin coordenadas van al final, en su orden original.
  - `STATUS_LABEL: Record<PetStatus,string>` = `{adoption:'En adopción', lost:'Perdida', found:'Encontrada', resolved:'Resuelta'}`.
  - `SPECIES_LABEL` = `{dog:'Perro', cat:'Gato', other:'Otro'}`.
  - `STATUS_COLOR: Record<PetStatus,string>`, tomado de `theme`.
  - `timeAgo(iso: string, now?: Date): string`: devuelve `'hace un momento' | 'hace 5 min' | 'hace 2 h' | 'hace 3 días'`.

- [ ] **Step 1: Tests que fallan:**
```ts
expect(normalizeBoPhone('71234567')).toBe('59171234567');
expect(normalizeBoPhone('+591 712 34 567')).toBe('59171234567');
expect(normalizeBoPhone('591-61234567')).toBe('59161234567');
expect(normalizeBoPhone('4664455')).toBeNull();      // fijo de Tarija: sin WhatsApp
expect(normalizeBoPhone('81234567')).toBeNull();
expect(whatsappUrl('7123 4567', 'Hola Luna')).toBe('https://wa.me/59171234567?text=Hola%20Luna');
expect(whatsappUrl('123', 'x')).toBeNull();
expect(formatDistance(0.83)).toBe('800 m');
expect(formatDistance(0.04)).toBe('100 m');
expect(formatDistance(2.34)).toBe('2,3 km');
expect(sortByDistance([{id:'a',lat:null,lng:null},{id:'b',lat:-21.54,lng:-64.73},{id:'c',lat:-21.60,lng:-64.73}], TARIJA_CENTER).map(x=>x.id)).toEqual(['b','c','a']);
expect(timeAgo('2026-11-28T10:00:00Z', new Date('2026-11-28T12:00:00Z'))).toBe('hace 2 h');
```
- [ ] **Step 2:** `npx jest src/lib`. Esperado: FAIL.
- [ ] **Step 3:** Implementar (`formatDistance` redondea a 100 m con un mínimo de `100 m` y usa `toFixed(1)` con coma).
- [ ] **Step 4:** `npx jest src/lib`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat(lib): contacto, geo, etiquetas y tiempo`

---

### Task 5: Feed de Inicio

**Files:**
- Create: `src/lib/feed.ts`, `src/lib/feed.test.ts`, `src/api/pets.ts`, `src/components/PetCard.tsx`, `src/components/PetCard.test.tsx`, `src/components/StatusChips.tsx`, `app/(tabs)/_layout.tsx`, `app/(tabs)/index.tsx`, y los placeholders `app/(tabs)/map.tsx`, `favorites.tsx` y `profile.tsx`

**Interfaces:**
- Consumes: la vista `pet_cards`, `STATUS_LABEL`, `timeAgo`, `sortByDistance`.
- Produces:
  - `type FeedFilter = { status: 'all' | PetStatus; search: string; sort: 'recent' | 'nearby' }`.
  - `feedFilterToParams(f: FeedFilter): { statuses: PetStatus[]; search: string | null }`.
  - `listPetCards(f: FeedFilter): Promise<PetCard[]>`.
  - `getPetCard(id: string): Promise<PetCard | null>`.
  - `<PetCard pet={PetCard} distanceKm?={number} />`.
  - `<StatusChips value onChange />` con los chips **Todos · Adopción · Perdidas · Encontradas · Resueltas**.

- [ ] **Step 1: Tests que fallan:**
  - `feedFilterToParams({status:'all',search:'  ',sort:'recent'})` devuelve `{statuses:['adoption','lost','found'], search:null}`: "Todos" deja fuera las resueltas.
  - `feedFilterToParams({status:'resolved',search:'San Roque',sort:'recent'})` devuelve `{statuses:['resolved'], search:'San Roque'}`.
  - `PetCard` renderiza `'Perdida'`, el nombre, `location_text`, `'Publicado por Ana'` y el badge `'Verificado'` cuando `owner_verified` es true; con `distanceKm=0.8` muestra `'800 m'`.
- [ ] **Step 2:** `npx jest src/lib/feed src/components/PetCard`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - `listPetCards` hace `.in('status', statuses)`, y si hay búsqueda agrega `.or('name.ilike.%s%,location_text.ilike.%s%')`, ordenado por `created_at desc`. Con `sort:'nearby'`, ordena en el cliente con `sortByDistance` usando la ubicación del navegador o, si no hay, `TARIJA_CENTER`.
  - Tabs: Inicio, Mapa, Favoritos y Perfil, con íconos.
  - Inicio: header con el logo, "Roquito" y el botón naranja "Buscar con IA" (que va a `/ai-match`), el buscador "Buscar mascota por nombre o zona…", los chips, el selector Recientes/Más cercanas, la lista y un FAB naranja "+" que lleva a `/create-pet` (pasando por `requireAuth`).
  - Estados de la lista: cargando con skeletons; vacía con el texto "No hay publicaciones todavía".
- [ ] **Step 4:** Tests en PASS. Con `npm run web` el feed muestra las publicaciones de la semilla.
- [ ] **Step 5: Commit** `feat(feed): inicio con filtros, búsqueda y orden por cercanía`

---

### Task 6: Detalle, favoritos y perfil

**Files:**
- Create: `app/pet/[id].tsx`, `src/api/favorites.ts`, `src/api/favorites.test.ts`, `app/(tabs)/favorites.tsx`, `app/(tabs)/profile.tsx`, `app/my-pets.tsx`, `src/components/ResolveDialog.tsx`, `src/components/ResolveDialog.test.tsx`
- Modify: `src/api/pets.ts` (agrega `listMyPets`, `deletePet` y `resolvePet`)

**Interfaces:**
- Consumes: `getPetCard`, `whatsappUrl`, `petContactMessage`, `mapsUrl`, `useAuth`, `requireAuth`.
- Produces:
  - `listFavorites(): Promise<PetCard[]>`.
  - `isFavorite(petId): Promise<boolean>`.
  - `toggleFavorite(petId): Promise<boolean>` (devuelve el estado nuevo).
  - `listMyPets(): Promise<PetCard[]>`.
  - `deletePet(id): Promise<void>`.
  - `resolvePet(id: string, resolution: ResolutionType): Promise<void>`: pone `status='resolved'`, `resolved_at=now()` y `resolution_type`.
  - `<ResolveDialog onResolve={(r: ResolutionType) => void} />` con las opciones "Volvió a casa gracias a Roquito", "Volvió a casa por otro medio", "Fue adoptado" y "Otro". P2 lo extiende con foto e historia.

- [ ] **Step 1: Tests que fallan:**
  - `toggleFavorite` sobre un favorito que no existe hace insert y devuelve true; sobre uno que existe hace delete y devuelve false (con el cliente Supabase mockeado).
  - `ResolveDialog`: al tocar "Fue adoptado" llama a `onResolve('adopted')`.
- [ ] **Step 2:** `npx jest src/api/favorites src/components/ResolveDialog`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - Detalle, según la spec base §4.2: galería de hasta 4 fotos, estado, especie, publicador (con insignia si está verificado), fecha, ubicación, ficha de información, descripción, contactos, y los botones **Contactar por WhatsApp** (se oculta si `whatsappUrl` devuelve null), **Compartir publicación** (`navigator.share` y, si no existe, copiar el enlace), **Guardar en favoritos** y **Ver ubicación en Google Maps** (solo si hay lat y lng).
  - Si el usuario es el dueño: Editar (va a `/edit-pet/[id]`), Marcar como resuelta (`ResolveDialog`) y Borrar (confirmación en un modal propio, nunca con `window.confirm`).
  - Una publicación resuelta muestra el sello "¡Volvió a casa!" y esconde el contacto.
  - Favoritos: lista con el estado vacío "No tienes favoritos".
  - Perfil: avatar, nombre, email, estado de verificación, teléfono, ciudad, número de publicaciones, y las acciones Crear publicación, Mis publicaciones y Cerrar sesión.
- [ ] **Step 4:** Tests en PASS. Prueba manual con `duena@roquito.dev`: guardar en favoritos, resolver y borrar.
- [ ] **Step 5: Commit** `feat: detalle, favoritos, perfil y mis publicaciones`

---

### Task 7: Crear y editar publicación (multi-foto, GPS)

**Files:**
- Create: `src/lib/petForm.ts`, `src/lib/petForm.test.ts`, `src/lib/photos.ts`, `src/lib/photos.test.ts`, `src/components/PhotoPicker.tsx`, `src/components/PetForm.tsx`, `app/create-pet.tsx`, `app/edit-pet/[id].tsx`
- Modify: `src/api/pets.ts` (agrega `createPet` y `updatePet`)

**Interfaces:**
- Produces:
  - `petFormSchema` (zod): `name` (mínimo 1), `species`, `status` (`'adoption'|'lost'|'found'`), `description` (mínimo 10), `location_text` (mínimo 3) y `contact_phone`, todos requeridos (`contact_phone` refinado con `normalizeBoPhone !== null` y el mensaje "Ingresa un celular boliviano válido"); `breed`, `age`, `gender`, `size`, `lat`, `lng`, `contact_phone2`, `contact_email` (email), `instagram`, `facebook` opcionales.
  - `type PetFormValues = z.infer<typeof petFormSchema>`.
  - `computeResize(w: number, h: number, maxSide = PHOTO_MAX_SIDE): { width: number; height: number } | null`: devuelve null si no hace falta achicar.
  - `uploadPetPhoto(uri: string, userId: string): Promise<string>`: comprime y sube a `pet-photos/{userId}/{uuid}.jpg`, y devuelve la URL pública.
  - `createPet(v: PetFormValues, photos: string[]): Promise<Pet>`: completa `lost_at = now()` si el estado es `lost`.
  - `updatePet(id: string, v: PetFormValues, photos: string[]): Promise<Pet>`.
  - `<PetForm initial? onSubmit(values, photos) suggested?: Set<keyof PetFormValues> />`.

- [ ] **Step 1: Tests que fallan:**
  - `computeResize(4000, 3000)` devuelve `{width:1280,height:960}`.
  - `computeResize(3000, 4000)` devuelve `{width:960,height:1280}`.
  - `computeResize(800, 600)` devuelve `null`.
  - `petFormSchema.safeParse({...validos, contact_phone:'4664455'}).success` es false y el issue dice "Ingresa un celular boliviano válido".
  - Con datos válidos, `success` es true.
- [ ] **Step 2:** `npx jest src/lib/petForm src/lib/photos`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - `PhotoPicker`: cámara o galería, hasta `MAX_PHOTOS`, con miniaturas, botón para quitar y la primera marcada "Portada".
  - `PetForm` con los campos de la spec base §4.4, el botón "Obtener coordenadas GPS actuales" (`expo-location`) y el teléfono principal precargado desde el perfil.
  - `create-pet` pasa por `requireAuth`. Si el usuario no está verificado, muestra una tarjeta que lo explica en lugar del formulario.
  - Al publicar: subir las fotos, `createPet` y navegar al detalle. La llamada a `processPet` la agrega Task 11.
  - `edit-pet/[id]` reutiliza `PetForm` con los valores existentes.
- [ ] **Step 4:** Tests en PASS. Prueba manual: publicar una mascota con 2 fotos; el archivo subido tiene 1280 px o menos de lado mayor.
- [ ] **Step 5: Commit** `feat: crear/editar publicación con multi-foto y GPS`

---

### Task 8: Núcleo de IA en el servidor y `ai-describe-pet` (feature A, backend)

**Files:**
- Create: `supabase/functions/_shared/types.ts` (copia de `AiDescription`; mantenerla en sincronía con `src/types.ts`), `_shared/constants.ts`, `_shared/ai.ts`, `_shared/gemini.ts`, `_shared/ai_mock.ts`, `_shared/images.ts`, `_shared/http.ts`, `supabase/functions/ai-describe-pet/{index,handler,handler_test}.ts`, `src/lib/noClientKeys.test.ts`

**Interfaces:**
- Produces:
```ts
// _shared/ai.ts
export interface ImagePart { mimeType: string; base64: string }
export interface Candidate { id: string; images: ImagePart[]; description: AiDescription }
export interface Scored { id: string; score: number; reasons: string[] }   // score 0..100
export interface AiClient {
  describePet(images: ImagePart[]): Promise<AiDescription>;
  embed(text: string): Promise<number[]>;                                    // length 768
  comparePets(query: { images: ImagePart[]; description: AiDescription }, candidates: Candidate[]): Promise<Scored[]>;
}
export function createAiClient(env: (k: string) => string | undefined): AiClient; // AI_MOCK=1 → mock
export function descriptionToText(d: AiDescription): string;
// _shared/images.ts
export function fetchImageParts(urls: string[], max?: number): Promise<ImagePart[]>;
// _shared/http.ts
export function json(body: unknown, status?: number): Response;   // con CORS
export function corsPreflight(req: Request): Response | null;
```
  - Endpoint `POST /functions/v1/ai-describe-pet`, body `{ images: ImagePart[] }` (de 1 a 4). Responde 200 con `AiDescription`, 400 si no hay imágenes y 502 con `{ error: 'ai_unavailable' }` si falla la IA.
  - Mock determinista: `describePet` deriva un descriptor fijo del hash SHA-256 de la primera imagen (misma imagen, mismo descriptor). `embed` es un vector de 768 componentes sembrado por el hash del texto y normalizado. `comparePets` devuelve 93 si la similitud coseno entre los embeddings de los textos es mayor que 0.99 y 20 en caso contrario, con `reasons` fijas (`['mismo color de pelaje', 'mismo tamaño']`).

- [ ] **Step 1: Tests que fallan:**
  - `handler_test.ts` (Deno):
    - Con el mock, `POST {images:[img]}` devuelve 200 y un `body.species` que pertenece a `['dog','cat','other']`.
    - La misma imagen dos veces da el mismo `suggested_description`.
    - `{images:[]}` devuelve 400.
    - Con un `AiClient` que lanza error, devuelve 502 con `{error:'ai_unavailable'}`.
    - `OPTIONS` devuelve los headers CORS.
  - `noClientKeys.test.ts`: recorre `app/` y `src/` y no encuentra ningún archivo que contenga `GEMINI` o `generativelanguage` (se excluye a sí mismo).
- [ ] **Step 2:** `npm run fn:test` y `npx jest src/lib/noClientKeys`. Esperado: FAIL.
- [ ] **Step 3:** Implementar `gemini.ts` con `fetch` a `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, usando `generationConfig: { responseMimeType: 'application/json', responseSchema }`, y `:embedContent` con `outputDimensionality: 768`. Timeout de 20 s con `AbortController`.
  - El prompt de `describePet` pide español, el formato exacto de `AiDescription` y `species:'other'` si no hay una mascota.
  - El prompt de `comparePets` recibe la consulta y los N candidatos (imágenes y descriptores) y pide, por candidato, `score` (0–100) y `reasons` (2 a 4 frases cortas en español con rasgos concretos, por ejemplo "collar rojo", "mancha blanca en el pecho").
- [ ] **Step 4:** Ambos comandos en PASS.
- [ ] **Step 5: Commit** `feat(ai): cliente Gemini/mock y ai-describe-pet`

---

### Task 9: Publicar en 30 segundos (feature A, UI)

**Files:**
- Create: `src/api/ai.ts`, `src/lib/aiSuggest.ts`, `src/lib/aiSuggest.test.ts`, `src/state/aiDraft.ts`
- Modify: `app/create-pet.tsx`, `src/components/PetForm.tsx`, `src/api/pets.ts` (`createPet` acepta `ai_description`)

**Interfaces:**
- Consumes: `ai-describe-pet`, `PetFormValues`.
- Produces:
  - `describePet(images: { base64: string; mimeType: string }[]): Promise<AiDescription>` (en `src/api/ai.ts`, vía `supabase.functions.invoke`).
  - `applyAiSuggestions(values: Partial<PetFormValues>, ai: AiDescription, touched: Set<keyof PetFormValues>): { values: Partial<PetFormValues>; suggested: Set<keyof PetFormValues> }`.
  - `aiDraft`: `{ get(): { photos: string[]; ai: AiDescription | null } | null; set(d): void; clear(): void }`, un store en memoria que usan `ai-match` y `create-pet`.
  - Mapeo: `species` va a `species`. `breed_guess` va a `breed`. `size` va a `size`. `estimated_age` va a `age`. `suggested_description` va a `description`. Si `species === 'other'`, no se aplica nada salvo la descripción.

- [ ] **Step 1: Tests que fallan:**
  - `applyAiSuggestions({}, aiPerro, new Set())` completa `species:'dog'`, `breed:'mestizo tipo labrador'`, `size:'medium'` y `description`, y `suggested` contiene esas 4 claves más `age`.
  - Con `touched = new Set(['description'])` y `values.description = 'mía'`, la descripción queda `'mía'` y no aparece en `suggested`.
  - Con `species:'other'`, `values.species` queda `undefined`.
- [ ] **Step 2:** `npx jest src/lib/aiSuggest`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. En `create-pet`, el primer paso es la foto. Al elegir la primera, se llama a `describePet` y se muestra el loader "✨ Analizando foto…". Después se aplican las sugerencias y `PetForm` marca los campos sugeridos con el chip "✨ sugerido por IA", que desaparece cuando el usuario edita el campo. Si la IA falla, aparece un toast "No pudimos analizar la foto, completa los datos" y se sigue con el formulario manual. Si existe `aiDraft` (viene de "Publicar como encontrada"), se precargan sus fotos y su descriptor con `status: 'found'`. El `ai_description` se guarda junto con la publicación.
- [ ] **Step 4:** Tests en PASS. Prueba manual con `AI_MOCK=1`: elegir una foto prellena 5 campos.
- [ ] **Step 5: Commit** `feat(A): publicar con IA en 30 segundos`

---

### Task 10: Notificaciones (centro en tiempo real y push web)

**Files:**
- Create: `supabase/migrations/20261128000002_notifications.sql`, `supabase/tests/notifications.test.sql`, `supabase/functions/_shared/notify.ts`, `supabase/functions/_shared/notify_test.ts`, `supabase/functions/_shared/clients.ts`, `supabase/functions/push-subscribe/{index,handler,handler_test}.ts`, `src/api/notifications.ts`, `src/api/push.ts`, `src/components/NotificationBell.tsx`, `src/components/NotificationBell.test.tsx`, `app/notifications.tsx`, `public/sw.js`, `public/manifest.json`, `public/icons/icon-192.png`, `public/icons/icon-512.png`
- Modify: `app/_layout.tsx` (registrar `/sw.js` en web), `app/(tabs)/index.tsx` (campana en el header)

**Interfaces:**
- Produces (SQL):
  - `notifications(id, user_id → profiles, type text check in ('match','nearby_lost','sighting','found_report'), title text not null, body text, pet_id uuid null, match_id uuid null, read_at timestamptz, created_at)`, con RLS de select y update solo sobre las propias filas. El insert lo hace únicamente `service_role`.
  - `push_subscriptions(id, user_id, endpoint text unique, subscription jsonb, created_at)`, con RLS sobre las filas propias.
  - Las dos tablas, más `pets` y `sightings`, se agregan a la publicación `supabase_realtime` (`sightings` se suma en Task 14).
- Produces (Deno):
  - `notify(db: SupabaseClient, push: PushSender, n: { userId: string; type: NotificationType; title: string; body?: string; petId?: string; matchId?: string }): Promise<void>`: inserta la fila y después envía push a cada suscripción. Los errores de push se registran y se tragan; las suscripciones que devuelven 404 o 410 se borran.
  - `interface PushSender { send(subscription: unknown, payload: string): Promise<{ statusCode: number }> }`, con `createPushSender(env)` sobre `npm:web-push` y VAPID.
  - `serviceClient(): SupabaseClient` y `userClient(req): SupabaseClient` en `_shared/clients.ts`.
- Produces (TS):
  - `listNotifications(): Promise<AppNotification[]>`.
  - `markAllRead(): Promise<void>`.
  - `subscribeNotifications(userId, onInsert: (n: AppNotification) => void): () => void`.
  - `enableWebPush(): Promise<'granted'|'denied'|'unsupported'>`: pide permiso, suscribe con `EXPO_PUBLIC_VAPID_PUBLIC_KEY` y hace POST a `push-subscribe`.
  - `<NotificationBell />`, con un badge de no leídas.
  - El payload push es `{ title, body, url }`, donde `url` lleva a `/match/{id}` o a `/pet/{id}`.

- [ ] **Step 1: Tests que fallan:**
  - pgTAP: un usuario no ve las notificaciones de otro, e `authenticated` no puede hacer insert en `notifications`.
  - `notify_test.ts`: con un `PushSender` falso que lanza error, la fila igual se inserta. Si el sender devuelve 410, la suscripción se borra. Con 2 suscripciones, se envían 2 mensajes.
  - `push-subscribe`: sin JWT responde 401; con JWT hace upsert por `endpoint`.
  - `NotificationBell.test.tsx`: con 2 notificaciones no leídas muestra el badge `2`; al recibir un `onInsert` pasa a `3`.
- [ ] **Step 2:** `npm run db:test`, `npm run fn:test` y `npx jest src/components/NotificationBell`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - `sw.js` maneja `push` (con `showNotification(title, {body, icon, data:{url}})`) y `notificationclick` (enfoca la pestaña abierta o abre `url`).
  - `manifest.json` lleva `name "Roquito"`, `short_name "Roquito"`, `start_url "/"`, `display "standalone"`, `theme_color "#F26B1D"`, `background_color "#FFFFFF"` y los íconos de 192 y 512 px.
  - En Perfil va la tarjeta "Activar alertas" con el botón que llama a `enableWebPush`. Si el permiso está denegado, muestra "Recibirás las alertas dentro de la app".
- [ ] **Step 4:** Todo en PASS. Prueba manual: insertar una notificación con `service_role` hace que la campana suba sin recargar.
- [ ] **Step 5: Commit** `feat: centro de notificaciones realtime + push web + PWA`

---

### Task 11: Embeddings y matching bidireccional (feature B, backend)

**Files:**
- Create: `supabase/migrations/20261128000003_ai_matching.sql`, `supabase/tests/matching.test.sql`, `supabase/functions/process-pet/{index,handler,handler_test}.ts`
- Modify: `src/api/ai.ts` (agrega `processPet`)

**Interfaces:**
- Produces (SQL):
  - `create extension vector`.
  - En `pets`: `+ ai_description jsonb`, `+ embedding vector(768)`, y un índice hnsw (`vector_cosine_ops`).
  - `matches(id, lost_pet_id → pets not null, found_pet_id → pets null, finder_id → profiles null, finder_photo_url text, finder_lat, finder_lng, score int check 0..100, reasons text[], status text check in ('pending','confirmed','dismissed') default 'pending', created_at, unique(lost_pet_id, found_pet_id))`. RLS de select: el dueño de la perdida, el dueño de la encontrada o el `finder_id`. Update de `status`: solo el dueño de la perdida.
  - `match_candidates(query vector(768), target_status text, target_species text, exclude_owner uuid, k int) returns table(id uuid, distance double precision)`: filtra por `status = target_status`, `species = target_species`, `owner_id <> exclude_owner`, `created_at > now() - interval '90 days'` y `embedding is not null`, y ordena por `embedding <=> query` con `limit k`.
- Produces (función):
  - `POST /functions/v1/process-pet`, body `{ pet_id }`. Exige el JWT del dueño o `service_role`. Responde `{ matches: number; alerted: number }`.
  - Pasos:
    1. Si `status` no está en (`lost`, `found`) o no hay fotos, responde `{0,0}`.
    2. Si falta `ai_description`, la calcula con `describePet` sobre las fotos.
    3. Calcula `embedding = embed(descriptionToText(ai))` y lo guarda.
    4. Pide `match_candidates` del estado opuesto con `k = 10`.
    5. Llama a `comparePets`.
    6. Por cada resultado con `score >= 70`, inserta en `matches` con `on conflict do nothing`. Solo si la fila es nueva, notifica:
       - Al dueño de la perdida, `type 'match'`: `¡Puede que encontraron a {nombre}!` / `{score}% de coincidencia. Toca para ver.`
       - Al dueño de la encontrada: `Esta mascota podría ser {nombre}` / `Está publicada como perdida. {score}% de coincidencia.`
    7. La alerta vecinal se agrega en Task 13.
  - `processPet(petId: string): Promise<void>` (cliente, fire-and-forget, registra los errores).

- [ ] **Step 1: Tests que fallan:**
  - pgTAP `match_candidates`:
    - No devuelve mascotas del mismo dueño.
    - No devuelve otra especie.
    - No devuelve las de más de 90 días.
    - Devuelve como máximo `k`.
    - Ordena por distancia ascendente.
  - `handler_test.ts` (mock y stack local):
    - Una perdida y una encontrada con la **misma foto** y de dueños distintos: procesar la encontrada da `matches: 1`, crea una fila `pending` con `score 93` y 2 notificaciones (una por dueño).
    - Procesarla otra vez da `matches: 0` y ninguna notificación nueva (idempotencia).
    - Con el match en `dismissed`, procesarla otra vez no notifica.
    - Una mascota en `adoption` da `{matches:0}`.
    - El mismo dueño en las dos publicaciones da `{matches:0}`.
    - Sin JWT, o con el JWT de otro usuario, da 403.
- [ ] **Step 2:** `npm run db:reset && npm run db:test && npm run fn:test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar la migración y la función. Conectar `processPet` en `create-pet` y `edit-pet` después de guardar.
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(B): embeddings + matching bidireccional con notificación`

---

### Task 12: Buscar con IA, aviso al dueño y pantalla de match (feature B, UI)

**Files:**
- Create: `supabase/functions/ai-match/{index,handler,handler_test}.ts`, `supabase/functions/report-found/{index,handler,handler_test}.ts`, `src/api/matches.ts`, `src/api/matches.test.ts`, `app/ai-match.tsx`, `app/match/[id].tsx`
- Modify: `src/api/ai.ts`

**Interfaces:**
- Produces:
  - `POST ai-match`, body `{ image: ImagePart }` (no exige login). Responde `{ description: AiDescription; results: { pet: PetCard; score: number; reasons: string[] }[] }`, con como máximo `SEARCH_RESULTS = 3` resultados ordenados por score descendente, candidatos `status='lost'` y misma especie (si `species === 'other'`, no filtra por especie). Si no hay candidatos, `results: []`.
  - `POST report-found`, body `{ lost_pet_id, score, reasons, image: ImagePart, lat?, lng? }` (exige login).
    - Sube la foto a `pet-photos/finders/{uid}/{uuid}.jpg` y hace insert en `matches` con `found_pet_id null`, `finder_id = uid`, `status pending`.
    - Notifica al dueño, `type 'found_report'`: `¡Encontraron a {nombre}!` / `Alguien encontró una mascota con {score}% de coincidencia.`
    - Responde `{ match_id }`.
    - Como máximo 1 aviso por par (`lost_pet_id`, `finder_id`) cada 24 h; si se repite, devuelve el `match_id` existente sin volver a notificar.
  - `searchMatches(image): Promise<{description, results}>`.
  - `reportFound(p): Promise<string>`.
  - `getMatch(id): Promise<MatchView>`, donde `MatchView = Match & { lost: PetCard; found: PetCard | null; finder_phone: string | null }` (el teléfono sale de la encontrada o del perfil del finder).
  - `confirmMatch(id): Promise<void>` y `dismissMatch(id): Promise<void>`.
  - `matchContactPhone(v: MatchView, viewerId: string): string | null`: el dueño ve el teléfono del que encontró y el que encontró ve el del dueño.

- [ ] **Step 1: Tests que fallan:**
  - `ai-match` (mock): con 5 perdidas en la semilla y la foto de una de ellas, devuelve como máximo 3 resultados, ordenados de mayor a menor, y el primero es esa mascota con `score 93`. Sin candidatos, devuelve `results: []`. Si la IA falla, devuelve 502.
  - `report-found`: sin JWT da 401. El primer aviso devuelve `match_id` y genera 1 notificación; el segundo dentro de 24 h devuelve el mismo `match_id` y 0 notificaciones nuevas.
  - `matches.test.ts`: `matchContactPhone` como dueño devuelve el teléfono del finder y como finder devuelve `lost.contact_phone`.
- [ ] **Step 2:** `npm run fn:test` y `npx jest src/api/matches`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - `ai-match.tsx`: el texto "¿Encontraste un perrito perdido? Tómale una fotografía…", los botones **Tomar fotografía** y **Elegir de galería**, y un loader animado "Buscando entre las mascotas perdidas…".
  - Cada resultado es una tarjeta con las dos fotos, el porcentaje grande, el chip "Coincidencia alta" si es de 70 o más, las razones como viñetas y el botón **Contactar al dueño**. Ese botón pasa por `requireAuth`, toma la ubicación del navegador si se permite, llama a `reportFound`, abre `whatsappUrl(lost.contact_phone, petContactMessage(nombre))` y navega a `/match/{id}`.
  - Debajo está el botón **Publicar como encontrada**, que hace `aiDraft.set({photos:[uri], ai: description})` y va a `/create-pet`.
  - Sin resultados se muestra "No encontramos coincidencias entre las mascotas perdidas", también con el botón Publicar como encontrada.
  - `match/[id].tsx`: las fotos lado a lado, el score, las razones y, para el dueño, **¡Es mi mascota!** (`confirmMatch`, después abre WhatsApp y luego `ResolveDialog`) y **No es** (`dismissMatch`). El que encontró ve el estado del match y el contacto del dueño.
- [ ] **Step 4:** Todo en PASS. Prueba manual del flujo, con `AI_MOCK=1` y dos navegadores.
- [ ] **Step 5: Commit** `feat(B): buscar con IA, avisar al dueño y pantalla de match`

---

### Task 13: Alerta vecinal tipo Amber (feature C)

**Files:**
- Create: `supabase/migrations/20261128000004_alerts.sql`, `supabase/tests/alerts.test.sql`, `src/components/AlertSettings.tsx`, `src/components/AlertSettings.test.tsx`
- Modify: `supabase/functions/process-pet/handler.ts` y `handler_test.ts`, `src/api/profile.ts`, `app/(tabs)/profile.tsx`

**Interfaces:**
- Produces (SQL):
  - En `profiles`: `+ home_lat double precision, + home_lng double precision, + alerts_enabled bool not null default true, + alert_radius_km int not null default 3 check in (1,3,5)`.
  - En `pets`: `+ alerted_at timestamptz`.
  - `profiles_within_radius(lat double precision, lng double precision, exclude uuid) returns table(id uuid, distance_km double precision)`: `alerts_enabled`, coordenadas no nulas, `distance_km(...) <= alert_radius_km` e `id <> exclude`. Es `security definer` y solo la ejecuta `service_role`.
- Produces (función): en `process-pet`, si `status = 'lost'`, hay `lat` y `lng` y `alerted_at is null`, notifica con `type 'nearby_lost'` a cada perfil devuelto. Título: `🚨 Se perdió {nombre}, {especie en minúscula} {colors[0]}, a {formatDistance(d)} de ti`. Body: `Toca para ver la publicación y ayudar.` Después pone `alerted_at = now()`. Suma la cantidad a `alerted`. Copiar `formatDistance` a `_shared/geo.ts` con el mismo test.
- Produces (TS): `updateMyProfile` acepta `home_lat`, `home_lng`, `alerts_enabled` y `alert_radius_km`. `<AlertSettings />` tiene el interruptor "Alertas de mascotas perdidas cerca de mí", el selector de radio 1/3/5 km y los botones "Usar mi ubicación actual" y "Elegir en el mapa".

- [ ] **Step 1: Tests que fallan:**
  - pgTAP: con la perdida en el centro de Tarija, un perfil a unos 0,8 km con radio 3 aparece; uno a unos 10 km no; uno con `alerts_enabled=false` no; el dueño no; un perfil sin coordenadas no.
  - `process-pet`: una perdida con coordenadas y 2 vecinos dentro del radio da `alerted: 2`; el título de la notificación es exactamente `🚨 Se perdió Roquito, perro café, a 800 m de ti`. Reprocesarla da `alerted: 0`. Una perdida **sin coordenadas** da `alerted: 0` sin error.
  - `AlertSettings.test.tsx`: elegir 5 km llama a `updateMyProfile({alert_radius_km:5})`.
- [ ] **Step 2:** `npm run db:test && npm run fn:test && npx jest src/components/AlertSettings`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. En el onboarding posterior al registro (o al primer ingreso a Perfil), un banner invita a "Activar alertas vecinales": guarda la ubicación y llama a `enableWebPush`.
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(C): alerta vecinal por radio`

---

### Task 14: Avistamientos y rastro (feature D)

**Files:**
- Create: `supabase/migrations/20261128000005_sightings.sql`, `supabase/tests/sightings.test.sql`, `supabase/functions/report-sighting/{index,handler,handler_test}.ts`, `src/api/sightings.ts`, `src/lib/trail.ts`, `src/lib/trail.test.ts`, `src/components/SightingForm.tsx`, `src/components/SightingTrail.tsx`
- Modify: `app/pet/[id].tsx`

**Interfaces:**
- Produces (SQL): `sightings(id, pet_id → pets on delete cascade, reporter_id → profiles null, reporter_name text, reporter_phone text, photo_url text, lat double precision not null, lng double precision not null, note text check (char_length(note) <= 280), seen_at timestamptz not null default now(), ai_confidence int, ip_hash text, created_at)`. Select público. El insert lo hace solo `service_role`. Se agrega a la publicación realtime.
- Produces (función): `POST report-sighting`, body `{ pet_id, lat, lng, seen_at?, note?, reporter_name?, reporter_phone?, image?: ImagePart }`. El JWT es opcional.
  - Responde 404 si la mascota no existe o no está `lost`.
  - Limitación de frecuencia: como máximo 5 avistamientos por `ip_hash` (SHA-256 de `x-forwarded-for` con salt) cada 10 min; al pasarse responde 429.
  - Con imagen: la sube y calcula `ai_confidence` como el `score` de `comparePets` contra la mascota.
  - Notifica al dueño con `type 'sighting'`: `Alguien vio a {nombre}` / `{note ?? 'Toca para ver dónde'}`.
  - Responde `{ id }`.
- Produces (TS):
  - `reportSighting(p): Promise<string>`.
  - `listSightings(petId): Promise<Sighting[]>`.
  - `buildTrail(sightings: Sighting[]): { order: number; lat: number; lng: number; seen_at: string }[]`: ordena por `seen_at` ascendente y numera desde 1.
  - `confidenceLabel(score: number | null): 'Coincidencia alta' | 'Coincidencia media' | 'Coincidencia baja' | null`, con cortes en 70 y 40.

- [ ] **Step 1: Tests que fallan:**
  - `report-sighting`: anónimo sin imagen devuelve 200 y notifica al dueño. El sexto en 10 min desde la misma IP devuelve 429. Sobre una mascota `found` devuelve 404. Con la misma imagen que la mascota (mock), `ai_confidence` es 93.
  - `trail.test.ts`: tres avistamientos desordenados se numeran 1, 2 y 3 por `seen_at`. `confidenceLabel(75)` devuelve `'Coincidencia alta'`, `confidenceLabel(50)` `'Coincidencia media'` y `confidenceLabel(null)` `null`.
- [ ] **Step 2:** `npm run db:test && npm run fn:test && npx jest src/lib/trail`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. En el detalle de una perdida va el botón **"Lo vi aquí"**, que abre `SightingForm`: foto opcional, ubicación por GPS o tocando el mini-mapa, la hora (por defecto, ahora), una nota de 280 caracteres como máximo y, sin sesión, nombre y teléfono opcionales. Más abajo, la línea de tiempo de avistamientos con su badge de confianza y `SightingTrail`: un mini-mapa con marcadores numerados y una polilínea en orden cronológico (usa el `PetMap` de Task 15; si se implementa antes, la línea de tiempo funciona sola).
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(D): avistamientos con rastro y aviso al dueño`

---

### Task 15: Mapa en vivo de Tarija (feature E)

**Files:**
- Create: `src/components/PetMap.tsx`, `src/lib/mapPins.ts`, `src/lib/mapPins.test.ts`
- Modify: `app/(tabs)/map.tsx`, `src/components/SightingTrail.tsx`

**Interfaces:**
- Consumes: `listPetCards`, `listSightings`, `theme`, realtime de `pets` y `sightings`.
- Produces:
  - `type Pin = { id: string; kind: 'lost'|'found'|'adoption'|'sighting'; lat: number; lng: number; petId: string; title: string; photo: string | null; isNew?: boolean }`.
  - `petsToPins(pets: PetCard[], sightings: Sighting[]): Pin[]`: excluye las resueltas y todo lo que no tenga coordenadas; los avistamientos solo cuentan si su mascota está `lost`.
  - `PIN_COLOR: Record<Pin['kind'], string>`, tomado de `theme`.
  - `<PetMap pins={Pin[]} center?={LatLng} onPinPress={(p: Pin) => void} polyline?={LatLng[]} />` (Google Maps vía `@vis.gl/react-google-maps`, clustering con `@googlemaps/markerclusterer`, centro por defecto en `TARIJA_CENTER` con zoom 14).

- [ ] **Step 1: Tests que fallan:**
  - `petsToPins` con una perdida con coordenadas, una perdida sin coordenadas, una resuelta y un avistamiento de la primera devuelve 2 pins: `kind 'lost'` y `kind 'sighting'`.
  - `PIN_COLOR.lost === '#DC2626'` y `PIN_COLOR.sighting === '#EAB308'`.
- [ ] **Step 2:** `npx jest src/lib/mapPins`. Esperado: FAIL.
- [ ] **Step 3:** Implementar `map.tsx`:
  - El mapa a pantalla completa, con `StatusChips` superpuestos (filtran los `kind`) y el botón "Cerca de mí", que centra en la ubicación del usuario.
  - Al tocar un pin aparece una tarjeta inferior con foto, nombre, estado y "Ver detalles".
  - Con la suscripción realtime, cuando se inserta una publicación o un avistamiento se agrega el pin con `isNew` y una animación de pulso CSS de 3 s.
  - `SightingTrail` reutiliza `PetMap` con `polyline`.
- [ ] **Step 4:** Test en PASS. Prueba manual: publicar desde otro navegador hace aparecer el pin con pulso sin recargar.
- [ ] **Step 5: Commit** `feat(E): mapa en vivo con pines, clustering y realtime`

---

### Task 16: E2E del guion de reencuentro y despliegue

**Files:**
- Create: `playwright.config.ts`, `e2e/demo.spec.ts`, `e2e/fixtures/roquito.jpg`, `vercel.json`
- Modify: `README.md` (secciones Despliegue y Demo)

**Interfaces:**
- Consumes: todo lo anterior, los usuarios de la semilla y `AI_MOCK=1`.

- [ ] **Step 1: Test E2E** `e2e/demo.spec.ts`, con dos `browser.newContext()` (dueña y vecino) y la geolocalización simulada dentro del radio:
  1. La dueña entra, abre `/create-pet`, sube `roquito.jpg`, ve el chip "✨ sugerido por IA", completa el nombre `Roquito`, el estado Perdida y el GPS, publica y llega al detalle.
  2. Al vecino le aparece en la campana `🚨 Se perdió Roquito` sin recargar.
  3. El vecino toca "Lo vi aquí", envía el avistamiento, y a la dueña le aparece `Alguien vio a Roquito`.
  4. El vecino abre `/ai-match`, sube `roquito.jpg`, ve `93%` y toca "Contactar al dueño" (se intercepta la apertura de `wa.me` y se comprueba que la URL empiece por `https://wa.me/591`).
  5. A la dueña le aparece `¡Encontraron a Roquito!`; la abre, toca "¡Es mi mascota!", elige "Volvió a casa gracias a Roquito", y la publicación muestra "¡Volvió a casa!".
- [ ] **Step 2:** Con `npm run db:reset`, `npm run fn:serve` (con `AI_MOCK=1`) y `npm run web` corriendo, ejecutar `npm run e2e`. Esperado: FAIL en el primer paso que falte y, después de corregir, PASS.
- [ ] **Step 3:** Configurar `vercel.json` (`buildCommand: "npx expo export -p web"`, `outputDirectory: "dist"` y un rewrite de todo a `/index.html`). Desplegar las migraciones (`supabase db push`), las funciones (`supabase functions deploy`) y los secrets (`supabase secrets set GEMINI_API_KEY=… VAPID_…`).
- [ ] **Step 4:** Prueba manual en producción con la IA real y dos celulares: pasos 1 a 5 completos. Si alguna razón del match no es concreta, ajustar el prompt de `comparePets`.
- [ ] **Step 5: Commit** `test(e2e): guion de reencuentro + config de despliegue`
