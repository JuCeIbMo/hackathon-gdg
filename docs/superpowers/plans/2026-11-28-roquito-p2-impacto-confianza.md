# Roquito P2 — Impacto y confianza · Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Sumar sobre P1 las features de impacto y confianza: contador e historias de reencuentro (G), afiche y estado de WhatsApp (F), moderación con IA, reportes y aviso anti-estafa (I), verificación manual asistida por IA con el panel `/admin`, y el reporte por voz (H).

**Architecture:** Igual que en P1. Se agregan tres métodos a `AiClient` (`moderatePet`, `reviewVerification` y `voiceToPet`), las Edge Functions `request-verification`, `admin-decide` y `ai-voice-to-pet`, y una cola de moderación unificada. Los afiches se generan en el cliente con canvas y jsPDF.

**Tech Stack:** Lo de P1, más `qrcode`, `jspdf`, `canvas-confetti` y MediaRecorder (web).

**Spec:** `docs/superpowers/specs/2026-11-28-roquito-hackathon-design.md` (§3 G, F, H, I, Verificación). **Requiere P1 completo** (`docs/superpowers/plans/2026-11-28-roquito-p1-nucleo-demo.md`): este plan usa sus nombres (`AiClient`, `notify`, `pet_cards`, `ResolveDialog`, `PetForm`, `applyAiSuggestions`, `requireAuth`).

## Global Constraints

- Todas las de P1.
- Solo publican los usuarios verificados (RLS). La única excepción son los avistamientos. La verificación la aprueba **una persona**: la IA solo deja el semáforo (`green`, `yellow` o `red`) y un resumen de una línea.
- Moderación: `ok`, `review` o `block`. Con `review` la publicación queda visible y entra a la cola. Con `block` no se publica y se le explica el motivo al dueño. Con **3 reportes** pasa a `hidden`.
- La vista pública `pet_cards` solo muestra `moderation_status in ('ok','review')`.
- Aviso anti-estafa, con este texto exacto: `Nunca pagues por adelantado para recuperar una mascota. Pedí una foto o un video actual.` Tiene la opción "No volver a mostrar".
- Encabezados del afiche: perdida `SE BUSCA`, encontrada `ENCONTRADO`, adopción `EN ADOPCIÓN`. Formatos: PNG de 1080×1920 y PDF A4 con tiras recortables.
- Las opciones de resolución son las 4 de P1. "Mascotas reunidas" cuenta `reunited_roquito` + `reunited_other`; "adoptadas" cuenta `adopted`.
- La cola de `/admin` se ordena por riesgo (red > yellow > green; los ítems sin riesgo van al final) y después por antigüedad, primero los más viejos.

## Review Focus

1. **Doble toque o dos admins decidiendo el mismo ítem.** La segunda decisión no se duplica ni notifica dos veces. Lo cubre el test de Task 3 (`admin-decide` sobre un ítem ya resuelto responde 409).
2. **Un usuario que se reporta solo o reporta la misma publicación varias veces.** Cuenta un reporte por usuario y por publicación, y el dueño no puede reportarse. Lo cubre el test de Task 2.
3. **Publicación bloqueada.** El dueño la sigue viendo en "Mis publicaciones" con el motivo, y el público no la ve ni por URL directa. Lo cubre el test de Task 2.
4. **El navegador no soporta MediaRecorder o se niega el micrófono.** El botón 🎤 se oculta o muestra "Tu navegador no permite grabar", y el formulario sigue funcionando. Lo cubre el test de Task 6.
5. **Nombre o señas muy largas en el afiche.** El texto se trunca con "…" y no se sale del lienzo. Lo cubre el test de Task 5 (`posterModel` limita los largos).

---

## Estructura de archivos

```
supabase/migrations/20261128000101_verification.sql
supabase/migrations/20261128000102_moderation.sql
supabase/migrations/20261128000103_impact.sql
supabase/functions/request-verification/{index,handler,handler_test}.ts
supabase/functions/admin-decide/{index,handler,handler_test}.ts
supabase/functions/ai-voice-to-pet/{index,handler,handler_test}.ts
supabase/functions/process-pet/handler.ts          (modifica: moderación primero)
supabase/functions/_shared/ai.ts, gemini.ts, ai_mock.ts   (modifica: 3 métodos nuevos)
app/admin.tsx  app/impacto.tsx  app/verification.tsx
src/api/verification.ts  src/api/admin.ts  src/api/reports.ts  src/api/impact.ts
src/lib/adminQueue.ts  src/lib/poster.ts  src/lib/voiceMerge.ts
src/components/ScamWarning.tsx  ReportDialog.tsx  PosterSheet.tsx  VoiceButton.tsx
               ImpactBanner.tsx  Celebration.tsx  ResolveDialog.tsx (modifica)
```

---

### Task 1: Solicitud de verificación con pre-análisis de IA

**Files:**
- Create: `supabase/migrations/20261128000101_verification.sql`, `supabase/tests/verification.test.sql`, `supabase/functions/request-verification/{index,handler,handler_test}.ts`, `src/api/verification.ts`, `app/verification.tsx`
- Modify: `supabase/functions/_shared/ai.ts`, `gemini.ts` y `ai_mock.ts`; `app/(tabs)/profile.tsx`

**Interfaces:**
- Produces (SQL):
  - En `profiles`: `+ role text not null default 'user' check in ('user','admin')`, que solo modifica `service_role` (se extiende el trigger de P1 Task 2).
  - `verification_requests(id, user_id → profiles, status text check in ('pending','approved','rejected') default 'pending', notes text, social_link text, urgent bool default false, ai_risk text check in ('green','yellow','red'), ai_summary text, reviewed_by uuid, reject_reason text, created_at, reviewed_at)`, con un índice único parcial que admite una sola `pending` por usuario. RLS: el usuario lee las suyas; el admin lee todas (`exists profiles where role='admin'`). La escritura la hacen solo las funciones (`service_role`).
  - `is_admin() returns bool` (security definer).
  - El check de `notifications.type` suma `'verification'` y `'moderation'`.
- Produces (AiClient): `reviewVerification(input: { profile: { name: string; phone: string | null; city: string | null }; notes: string | null; social_link: string | null; pets_count: number; reports_against: number }): Promise<{ risk: 'green'|'yellow'|'red'; summary: string }>`. En el mock: perfil completo y 0 reportes da `green`; falta el teléfono da `yellow`; con algún reporte, `red`. El `summary` en español tiene 120 caracteres como máximo.
- Produces (función): `POST request-verification`, body `{ notes?, social_link?, urgent? }` (exige JWT).
  - Responde 422 `{error:'incomplete_profile'}` si faltan nombre o teléfono, y 409 si ya hay una solicitud `pending` o el usuario ya está verificado.
  - Crea la solicitud, pone `profiles.verification_status='pending'` y calcula el riesgo con la IA. Si la IA falla, `ai_risk` queda null y la solicitud se crea igual.
  - Responde `{ id }`.
- Produces (TS): `requestVerification(p: { notes?: string; social_link?: string; urgent?: boolean }): Promise<string>` y `getMyVerificationRequest(): Promise<VerificationRequest | null>`.

- [ ] **Step 1: Tests que fallan:**
  - pgTAP: un usuario común no puede cambiarse `role` ni `verification_status`; no puede leer solicitudes ajenas; un admin las lee todas.
  - `handler_test.ts`: con el perfil completo da 200, `ai_risk 'green'` y el perfil en `pending`; una segunda llamada da 409; sin teléfono da 422; si la IA lanza error da 200 con `ai_risk null`.
- [ ] **Step 2:** `npm run db:reset && npm run db:test && npm run fn:test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. La pantalla `verification.tsx` tiene un formulario (motivo y enlace a red social opcionales), los requisitos con check (nombre ✓ teléfono ✓) y el estado actual: "En revisión", "Rechazada: {motivo}" o "Verificada". La tarjeta del Perfil lleva a esa pantalla.
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(verif): solicitud con pre-análisis de IA`

---

### Task 2: Moderación con IA, reportes y aviso anti-estafa (feature I)

**Files:**
- Create: `supabase/migrations/20261128000102_moderation.sql`, `supabase/tests/moderation.test.sql`, `src/api/reports.ts`, `src/components/ReportDialog.tsx`, `src/components/ScamWarning.tsx`, `src/components/ScamWarning.test.tsx`
- Modify: `supabase/functions/process-pet/handler.ts` y `handler_test.ts`, `_shared/ai*.ts`, `app/pet/[id].tsx`, `app/my-pets.tsx`, la vista `pet_cards`

**Interfaces:**
- Produces (SQL):
  - En `pets`: `+ moderation_status text not null default 'ok' check in ('ok','review','block','hidden'), + moderation_reason text`. El trigger que protege estas columnas es el mismo patrón que `verification_status`: el dueño no puede cambiarlas.
  - `reports(id, pet_id → pets on delete cascade, reporter_id → profiles, reason text check in ('spam','estafa','no_es_mascota','contenido_inapropiado','otro'), notes text, status text check in ('open','resolved') default 'open', created_at, unique(pet_id, reporter_id))`. RLS: insert por `authenticated` con `reporter_id = auth.uid()` y sin ser dueño de la publicación; select solo para el admin.
  - El trigger `after insert on reports` pone `moderation_status='hidden'` cuando la publicación llega a 3 reportes `open`.
  - Se recrea `pet_cards` con el filtro `moderation_status in ('ok','review')`.
  - `my_pets` es una vista, o una consulta directa a `pets` con `owner_id = auth.uid()`, que incluye los estados `block` y `hidden`.
- Produces (AiClient): `moderatePet(input: { images: ImagePart[]; text: string }): Promise<{ verdict: 'ok'|'review'|'block'; reason: string | null }>`. En el mock: un texto que cumple `/(pag|deposit|transfer|dinero|recompensa)/i` da `review` con el motivo "Pide dinero"; uno que contiene `MOCK_BLOCK` da `block` con "Contenido no permitido"; todo lo demás da `ok`.
- Produces (función): `process-pet` **modera primero**, para cualquier estado. Con `block` o `review` guarda `moderation_status` y `moderation_reason`. Con `block` notifica al dueño con `type 'moderation'`: `Tu publicación de {nombre} no fue publicada` / `{reason}`, y se corta: no hay matching ni alertas. Si la IA falla, queda `ok`.
- Produces (TS): `reportPet(petId: string, reason: ReportReason, notes?: string): Promise<void>` y `<ScamWarning onContinue />`, que guarda `roquito.scamWarning.dismissed` en localStorage.

- [ ] **Step 1: Tests que fallan:**
  - pgTAP:
    - Después de 3 reportes de usuarios distintos, la publicación queda `hidden` y desaparece de `pet_cards`.
    - Un segundo reporte del mismo usuario falla por `unique`.
    - El dueño no puede reportar su propia publicación.
    - El dueño no puede cambiar `moderation_status`.
    - Una publicación en `block` no aparece en `pet_cards` como `anon`, pero el dueño la ve en `my_pets`.
  - `process-pet`:
    - Con la descripción "Se da recompensa, depositar antes", queda `review` y el matching sigue corriendo.
    - Con `MOCK_BLOCK`, queda `block`, hay 1 notificación `moderation` y `matches: 0`.
  - `ScamWarning.test.tsx`: se muestra el texto exacto. Al tocar "Continuar" se llama a `onContinue`. Con "No volver a mostrar" marcado, la segunda vez llama a `onContinue` directamente.
- [ ] **Step 2:** `npm run db:test && npm run fn:test && npx jest src/components/ScamWarning`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - El botón de WhatsApp del detalle y de la pantalla de match, en publicaciones `lost` o `found`, pasa por `ScamWarning`.
  - El detalle suma la acción "Reportar publicación", que abre `ReportDialog` (exige login y no se muestra al dueño).
  - En "Mis publicaciones" aparecen los badges "En revisión" y "Bloqueada: {motivo}".
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(I): moderación IA, reportes y aviso anti-estafa`

---

### Task 3: Panel `/admin` con cola unificada y decisión en un toque

**Files:**
- Create: `supabase/functions/admin-decide/{index,handler,handler_test}.ts`, `src/lib/adminQueue.ts`, `src/lib/adminQueue.test.ts`, `src/api/admin.ts`, `app/admin.tsx`

**Interfaces:**
- Produces:
  - `type QueueItem = { kind: 'verification' | 'pet_review' | 'report'; id: string; created_at: string; risk: 'green'|'yellow'|'red'|null; urgent: boolean; title: string; summary: string; petId?: string; userId?: string }`.
  - `sortQueue(items: QueueItem[]): QueueItem[]`: primero `urgent`, después el riesgo (red, yellow, green, null) y después `created_at` ascendente.
  - `loadQueue(): Promise<QueueItem[]>`: junta las verificaciones `pending`, las publicaciones en `review` o `hidden` y los reportes `open` agrupados por publicación. El `summary` de un reporte es `"{n} reportes: {motivos}"`.
  - `POST admin-decide`, body `{ kind, id, decision: 'approve'|'reject', reason? }` (exige `is_admin`, si no responde 403).
    - **Verificación:** al aprobar, la solicitud pasa a `approved` y el perfil a `verified`, y se notifica `¡Tu cuenta fue verificada!` / `Ya puedes publicar.`. Al rechazar, pasa a `rejected` con `reject_reason`, el perfil a `rejected`, y se notifica `Tu verificación fue rechazada` / `{reason}`.
    - **Publicación o reporte:** al aprobar, `moderation_status` vuelve a `ok` y los reportes quedan `resolved`. Al rechazar, `moderation_status` pasa a `block` con `moderation_reason = reason`, los reportes quedan `resolved` y se notifica al dueño.
    - Si el ítem ya fue resuelto, responde 409.
  - `REJECT_REASONS = ['Datos incompletos', 'Información falsa', 'Spam o estafa', 'Foto no válida', 'Otro']`.
  - `decide(p): Promise<void>` en el cliente.

- [ ] **Step 1: Tests que fallan:**
  - `adminQueue.test.ts`: con los ítems `[green viejo, red nuevo, null viejo, yellow, urgent green nuevo]`, el orden queda `[urgent, red, yellow, green, null]`.
  - `admin-decide`:
    - Un no admin recibe 403.
    - Aprobar una verificación deja el perfil `verified` y genera 1 notificación.
    - Aprobarla otra vez da 409 sin notificación nueva.
    - Rechazar una publicación en `review` la deja `block`, con los reportes `resolved` y 1 notificación al dueño.
- [ ] **Step 2:** `npm run fn:test && npx jest src/lib/adminQueue`. Esperado: FAIL.
- [ ] **Step 3:** Implementar `admin.tsx`, protegida: si el usuario no es admin, redirige a `/`.
  - Filtros por tipo (Todo, Verificaciones, Publicaciones, Reportes) y un contador.
  - Cada fila muestra el punto de color del semáforo, la etiqueta "URGENTE" si corresponde, el título, el resumen de la IA y la fecha, más los botones ✓ **Aprobar** y ✕ **Rechazar**. Rechazar despliega `REJECT_REASONS` como chips: un toque elige el motivo y confirma.
  - Al decidir, el ítem sale con una animación y se refresca la cola.
  - En el Perfil, los admins ven un acceso "Panel admin".
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(admin): cola unificada con decisión en un toque`

---

### Task 4: Contador de impacto e historias de reencuentro (feature G)

**Files:**
- Create: `supabase/migrations/20261128000103_impact.sql`, `supabase/tests/impact.test.sql`, `src/api/impact.ts`, `src/components/ImpactBanner.tsx`, `src/components/Celebration.tsx`, `app/impacto.tsx`
- Modify: `src/components/ResolveDialog.tsx` y su test, `src/api/pets.ts` (`resolvePet`), `app/(tabs)/index.tsx`, `app/pet/[id].tsx`

**Interfaces:**
- Produces (SQL):
  - En `pets`: `+ reunion_photo_url text, + reunion_story text check (char_length(reunion_story) <= 500)`.
  - `impact_stats() returns table(reunited int, adopted int, active int, avg_hours_to_reunion numeric)`, con grant a `anon`:
    - `reunited` cuenta los `resolution_type in ('reunited_roquito','reunited_other')`.
    - `active` cuenta los estados `lost`, `found` y `adoption` con `moderation_status` en (`ok`, `review`).
    - `avg_hours_to_reunion` promedia `resolved_at - coalesce(lost_at, created_at)` en las reunidas.
  - La vista `reunion_stories` devuelve id, name, cover_url, reunion_photo_url, reunion_story y resolved_at, para las resueltas con historia o foto, de la más reciente a la más vieja. Es de lectura pública.
- Produces (TS):
  - `resolvePet(id: string, resolution: ResolutionType, extra?: { photoUri?: string; story?: string }): Promise<void>`.
  - `getImpactStats(): Promise<ImpactStats>`.
  - `listReunionStories(limit?: number): Promise<ReunionStory[]>`.
  - `formatAvgTime(hours: number | null): string`: devuelve `'—'`, `'5 h'` o `'2,5 días'` (desde 48 h se expresa en días).
  - `<Celebration />` (canvas-confetti con los colores primario y `found`).
  - `<ImpactBanner />`: `🐾 {reunited} mascotas reunidas en Tarija`, que lleva a `/impacto`.

- [ ] **Step 1: Tests que fallan:**
  - pgTAP: con 2 `reunited_roquito`, 1 `reunited_other`, 1 `adopted` y 2 `lost`, `impact_stats()` devuelve `reunited 3, adopted 1, active 2`; con `lost_at` 10 h antes del `resolved_at`, en todas las reunidas, `avg_hours_to_reunion` es 10.
  - `formatAvgTime(5)` da `'5 h'`, `formatAvgTime(60)` da `'2,5 días'` y `formatAvgTime(null)` da `'—'`.
  - `ResolveDialog` extendido: elegir "Volvió a casa gracias a Roquito" muestra el paso opcional "Comparte la historia" (foto y texto) con los botones "Compartir y terminar" y "Omitir", y llama a `onResolve('reunited_roquito', {story:'…'})`.
- [ ] **Step 2:** `npm run db:test && npx jest src/api/impact src/components/ResolveDialog`. Esperado: FAIL.
- [ ] **Step 3:** Implementar:
  - Al resolver con `reunited_*` o `adopted`, se monta `Celebration` y aparece el botón "Compartir historia" (`navigator.share` con el enlace a `/impacto`).
  - `/impacto` muestra 4 cifras grandes animadas: reunidas, adoptadas, activas y tiempo promedio. Debajo, un muro de historias en grilla.
  - `ImpactBanner` va arriba del feed de Inicio.
  - El detalle de una publicación resuelta muestra el sello "¡Volvió a casa!" y, si existen, la foto y la historia del reencuentro.
- [ ] **Step 4:** Todo en PASS.
- [ ] **Step 5: Commit** `feat(G): impacto, celebración e historias de reencuentro`

---

### Task 5: Afiche y estado de WhatsApp (feature F)

**Files:**
- Create: `src/lib/poster.ts`, `src/lib/poster.test.ts`, `src/lib/posterRender.ts`, `src/components/PosterSheet.tsx`
- Modify: `app/pet/[id].tsx`, `app/create-pet.tsx`

**Interfaces:**
- Produces:
  - `type PosterModel = { headline: 'SE BUSCA' | 'ENCONTRADO' | 'EN ADOPCIÓN'; color: string; name: string; species: string; marks: string[]; zone: string; phone: string; url: string; photo: string | null }`.
  - `posterModel(pet: PetCard, appUrl: string): PosterModel`:
    - El color del encabezado sale de `STATUS_COLOR`.
    - `marks` toma `ai_description.distinctive_marks` (o, si no hay, la primera oración de `description`), con un máximo de 3 de 60 caracteres cada una, truncadas con `…`.
    - `name` tiene 24 caracteres como máximo y `zone` 40, también con `…`.
    - `phone` se formatea como `7xx xx xxx`.
    - `url` es `${appUrl}/pet/${id}`.
  - `renderStoryPng(m: PosterModel): Promise<Blob>`: canvas de 1080×1920, con la foto en el 55% superior y la banda del encabezado en el color de estado, en letra grande y gruesa. Debajo van el nombre, las señas, la zona y el teléfono gigante, y un QR de 280 px (librería `qrcode`) con la leyenda "Escanea para ver y ayudar".
  - `renderPosterPdf(m: PosterModel): Promise<Blob>`: un A4 vertical (jsPDF) con la misma jerarquía y, abajo, 8 tiras verticales recortables con `Roquito · {nombre} · {teléfono}`.
  - `<PosterSheet pet={PetCard} />`: muestra la vista previa y los botones "Compartir en estado" (`navigator.share({files:[png]})` y, si no se puede, descarga), "Descargar PDF" y "Descargar imagen".

- [ ] **Step 1: Tests que fallan** (`poster.test.ts`, sobre funciones puras):
  - Una perdida da `headline 'SE BUSCA'` y `color '#DC2626'`; una encontrada da `'ENCONTRADO'`; una en adopción, `'EN ADOPCIÓN'`.
  - Con 5 señas, `marks` queda con 3; una seña de 100 caracteres termina en `…` y tiene 60 de largo.
  - Un nombre de 40 caracteres queda en 24 con `…`.
  - `phone` de `'59171234567'` queda como `'712 34 567'`.
  - `url` es `'https://roquito.app/pet/abc'`.
- [ ] **Step 2:** `npx jest src/lib/poster`. Esperado: FAIL.
- [ ] **Step 3:** Implementar `posterRender.ts` y `PosterSheet`. El botón "Crear afiche" lo ve el dueño en el detalle, y también aparece en la pantalla de éxito que se muestra justo después de publicar.
- [ ] **Step 4:** Test en PASS. Prueba manual: el PNG mide 1080×1920, se lee de lejos y el QR abre la publicación; el PDF imprime una sola hoja A4 con las tiras.
- [ ] **Step 5: Commit** `feat(F): afiche PDF y estado 1080x1920 con QR`

---

### Task 6: Reportar hablando (feature H)

**Files:**
- Create: `supabase/functions/ai-voice-to-pet/{index,handler,handler_test}.ts`, `src/lib/voiceMerge.ts`, `src/lib/voiceMerge.test.ts`, `src/components/VoiceButton.tsx`, `src/components/VoiceButton.test.tsx`
- Modify: `_shared/ai*.ts`, `src/api/ai.ts`, `app/create-pet.tsx`

**Interfaces:**
- Produces (AiClient): `voiceToPet(audio: { mimeType: string; base64: string }): Promise<VoiceFields>`, donde `VoiceFields = { name?: string; species?: Species; status?: 'adoption'|'lost'|'found'; description?: string; location_text?: string; contact_phone?: string; lost_at?: string }`. El mock devuelve un `VoiceFields` fijo (Luna, perro, lost, "cerca del mercado campesino", `71234567`).
- Produces (función): `POST ai-voice-to-pet`, body `{ audio }`. Responde 200 con `VoiceFields`, 400 sin audio o con más de 60 s (aproximado por tamaño mayor a 2 MB) y 502 si falla la IA.
- Produces (TS):
  - `voiceToPet(audio): Promise<VoiceFields>`.
  - `mergeVoiceFields(values: Partial<PetFormValues>, v: VoiceFields, touched: Set<keyof PetFormValues>, photoSuggested: Set<keyof PetFormValues>): { values; suggested: Set<keyof PetFormValues> }`. Completa los campos vacíos o no tocados. Si la descripción ya vino de la foto, **concatena** la de la voz después de `\n\n` en lugar de pisarla. Un teléfono de la voz que no pasa `normalizeBoPhone` se ignora.
  - `<VoiceButton onResult={(v: VoiceFields) => void} />` (MediaRecorder, con un máximo de 60 s y un contador visible).

- [ ] **Step 1: Tests que fallan:**
  - `mergeVoiceFields` con valores vacíos completa nombre, especie, estado, ubicación y teléfono.
  - Con una `description` que vino de la foto, el resultado es `foto + '\n\n' + voz`.
  - Un campo tocado no se pisa.
  - Un teléfono `'4664455'` se ignora.
  - `VoiceButton.test.tsx`: sin `MediaRecorder` en `window`, muestra "Tu navegador no permite grabar" y no ofrece el botón de grabar.
  - `ai-voice-to-pet`: sin audio da 400; con el mock da 200 y `name 'Luna'`.
- [ ] **Step 2:** `npx jest src/lib/voiceMerge src/components/VoiceButton && npm run fn:test`. Esperado: FAIL.
- [ ] **Step 3:** Implementar. En `create-pet` va el botón 🎤 **"Contalo con tu voz"** junto a la foto. Mientras se graba hay una onda o pulso y el texto "Escuchando… cuéntanos qué pasó". Después aparece "✨ Analizando…" y los campos se completan con el chip "✨ sugerido por IA". Si la IA falla, un toast avisa y se sigue con el formulario manual.
- [ ] **Step 4:** Todo en PASS. Prueba manual con la IA real: un audio de ejemplo prellena nombre, zona y teléfono.
- [ ] **Step 5: Commit** `feat(H): reportar hablando con IA`
