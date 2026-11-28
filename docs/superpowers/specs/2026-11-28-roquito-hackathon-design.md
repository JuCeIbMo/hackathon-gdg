# Roquito — Spec de features para ganar la hackathon GDG

> Parte de la spec base (`roquito-spec.md`, app en https://roquitocon.vercel.app/). Este documento define **qué construir** para la versión de hackathon. Se mantiene el stack actual (Expo / React Native Web + Supabase + Gemini, en Vercel) y se agrega solo lo indispensable para las features.

## 1. Tesis para ganar

**"Que ninguna mascota de Tarija se quede sin volver a casa."**

El jurado evalúa sobre todo **impacto social**, y la presentación es **una demo en vivo con pitch**. Todo el producto se ordena alrededor de un solo momento que el jurado tiene que ver ocurrir en el escenario: **un reencuentro de punta a punta en menos de 2 minutos**.

### 1.1 Guion de la demo (es el criterio de aceptación principal)

| # | Actor | Qué pasa en pantalla |
|---|---|---|
| 1 | Dueña (celular A) | Saca una foto a "Roquito" → la IA completa el formulario → confirma → **publicado como Perdido** en ~30 s. |
| 2 | Vecinos (celular B y proyector) | Llega la notificación push **"🚨 Se perdió un perro a 800 m de ti"**. El pin aparece en el mapa en vivo. |
| 3 | Vecino (celular B) | Toca **"Lo vi aquí"** y deja una foto y su ubicación → la dueña recibe "Alguien vio a Roquito" y en el mapa aparece el rastro. |
| 4 | Vecino (celular B) | Más tarde lo encuentra: **"Buscar con IA"** → foto → **"93% de coincidencia: es Roquito"**, con las razones ("collar rojo, mancha blanca en el pecho, mismo tamaño"). |
| 5 | Dueña (celular A) | Vibra el celular frente al jurado: **"¡Encontraron a Roquito!"** → abre el match → **WhatsApp** con un mensaje ya escrito. |
| 6 | Dueña | **"Ya volvió a casa"** → animación de celebración → el **contador de impacto** sube: "128 mascotas reunidas en Tarija". |

En el pitch se muestran además: el afiche autogenerado (F), el reporte por voz (H), la placa QR Roquito ID (J) y los refugios aliados (K).

## 2. Base que se arregla primero (lo que exigen todas las features)

1. **IA en el servidor.** Se eliminan el modal "Configurar Gemini API" y la key en el cliente. Toda llamada a Gemini pasa por Edge Functions de Supabase, con la key guardada en secrets.
2. **Editar, borrar y resolver** las publicaciones propias desde "Mis publicaciones" y desde el detalle (solo el dueño).
3. **PWA instalable**: manifest, íconos y `display: standalone`. Se necesita para el push web y para que en la demo se vea como una app.
4. **Compresión de fotos** antes de subirlas (lado mayor de 1280 px, JPEG ~0.8). Se permiten **hasta 4 fotos** por publicación; la primera es la portada.
5. **Login y registro** visibles (email y Google). El visitante puede ver el feed y el detalle sin cuenta; para lo demás tiene que iniciar sesión.

## 3. Features

### Nivel 1 — Núcleo de la demo

#### A. Publicar en 30 segundos con IA
- En "Crear publicación", el primer paso es **la foto**. Al subirla, se llama a `ai-describe-pet`.
- La IA devuelve un descriptor estructurado y **prellena** el formulario: especie, raza probable, colores, tamaño, edad estimada, género (si se puede deducir) y una descripción física redactada con las señas particulares.
- Los campos prellenados llevan una marca "✨ sugerido por IA" y son editables. El usuario solo completa lo que la IA no puede saber: nombre, estado, ubicación (con el botón GPS) y teléfono, que se toma del perfil.
- El descriptor se guarda en `pets.ai_description` (jsonb) y se calcula `pets.embedding` para el matching.
- Si la IA falla, el formulario manual sigue funcionando igual. La IA nunca bloquea.

**Descriptor (`ai_description`):**
```json
{
  "species": "dog|cat|other",
  "breed_guess": "mestizo tipo labrador",
  "colors": ["café", "blanco"],
  "size": "small|medium|large",
  "coat": "corto",
  "estimated_age": "adulto",
  "distinctive_marks": ["mancha blanca en el pecho", "oreja izquierda caída"],
  "collar": "collar rojo con placa",
  "suggested_description": "Perro mestizo café de tamaño mediano…"
}
```

#### B. Match bidireccional automático
- Cuando se publica o edita una mascota con estado **Perdida** o **Encontrada**, se ejecuta `ai-match` contra las publicaciones del **estado opuesto** que estén activas (no resueltas, de los últimos 90 días y de la misma especie).
- **Pipeline:** búsqueda por embedding (pgvector, top 10) → Gemini compara **las imágenes y los descriptores** del top 10 → devuelve `score` (0–100) y `reasons[]` en lenguaje natural.
- Los matches con `score ≥ 70` se guardan en `matches` y se **notifica** a los dos dueños: al de la perdida, "Puede que encontraron a Luna (87%)"; al de la encontrada, "Esta mascota podría ser Luna, que está perdida".
- **"Buscar con IA"** (la pantalla actual `/ai-match`) usa el mismo pipeline con una foto suelta, sin publicar. Muestra hasta 3 resultados ordenados, cada uno con su porcentaje, sus razones y los botones **"Contactar al dueño"** (WhatsApp) y **"Publicar como encontrada"**, que prellena el formulario con la foto y el descriptor ya calculados.
- Pantalla del match: las dos fotos lado a lado, el porcentaje, las razones y las acciones **"¡Es mi mascota!"** (confirma el match, abre WhatsApp y propone resolver) y **"No es"** (descarta el match, que no se vuelve a notificar).

#### C. Alerta vecinal tipo Amber
- El perfil guarda la **ubicación aproximada** del usuario (la última que dio el GPS o un punto elegido en el mapa), `alerts_enabled` (activado por defecto al aceptar notificaciones) y `alert_radius_km` (1, 3 o 5; por defecto 3).
- Al publicar una **Perdida** con coordenadas, se notifica por push a todos los usuarios con alertas activas dentro de su radio (excepto al dueño): "🚨 Se perdió [Nombre], [especie] [color], a [distancia] de ti". El push abre el detalle.
- Además de push, existe un **centro de notificaciones** dentro de la app (campana en el header, con Supabase Realtime). Si el push falla, la notificación llega igual en vivo; es el respaldo de la demo.

#### D. Avistamientos ("Lo vi aquí")
- En el detalle de una **Perdida**, el botón **"Lo vi aquí"** abre un formulario mínimo: foto opcional, ubicación (GPS o pin en el mapa), hora (por defecto, ahora) y una nota corta. Se puede usar sin cuenta (con nombre y teléfono opcionales) para no perder avisos.
- Si el avistamiento trae foto, la IA la compara con la mascota y muestra un indicador de confianza ("Coincidencia alta").
- El dueño recibe una notificación por cada avistamiento.
- El detalle muestra los avistamientos en una línea de tiempo y en un **mini-mapa con el rastro**: los puntos numerados en orden cronológico, unidos por una línea.

#### E. Mapa en vivo de Tarija
- Pestaña nueva **"Mapa"** en la navegación inferior: **Inicio · Mapa · Favoritos · Perfil**.
- Pines por estado (rojo: perdida, verde: encontrada, azul: adopción, amarillo: avistamiento), con agrupación cuando hay muchos. Al tocar un pin aparece una tarjeta con la foto y el enlace al detalle.
- Filtros iguales a los del feed y un botón **"Cerca de mí"**. Cuando una publicación es nueva, su pin aparece en tiempo real con una animación de pulso; en la demo se ve en el proyector.
- El feed de Inicio también gana el orden **"Más cercanas"**, usando lat/lng.

### Nivel 2 — Pulido que muestra impacto

#### F. Afiche y estado de WhatsApp autogenerados
- Botón **"Crear afiche"** en el detalle, solo para el dueño, y también visible justo después de publicar.
- Genera dos formatos:
  1. **Imagen vertical 1080×1920** para estados de WhatsApp, Instagram y Facebook: foto grande, un encabezado según el estado ("SE BUSCA" / "ENCONTRADO" / "EN ADOPCIÓN"), nombre, señas principales, zona, teléfono y un **QR** a la publicación.
  2. **PDF A4 imprimible** para postes y tiendas, con la misma información y tiras recortables con el teléfono en la parte de abajo.
- Se puede compartir directamente con la API nativa de compartir o descargar. El diseño es fuerte y legible a distancia, no una tarjeta genérica.

#### G. Contador de impacto e historias de reencuentro
- Al resolver una publicación se pregunta **cómo terminó**: "Volvió a casa gracias a Roquito", "Volvió a casa por otro medio", "Fue adoptado" o "Otro". Opcionalmente se agrega una foto del reencuentro y un mensaje corto.
- Si terminó en reencuentro o adopción, hay una **animación de celebración** (confeti) y la opción de compartir la historia.
- **Página pública `/impacto`** con mascotas reunidas, adoptadas, publicaciones activas, el tiempo promedio hasta el reencuentro y un muro de historias de reencuentro. Un banner en Inicio muestra el número principal ("🐾 128 mascotas reunidas en Tarija").
- En el detalle, las publicaciones resueltas muestran un sello "¡Volvió a casa!" en lugar de los botones de contacto.

#### H. Reportar hablando
- En "Crear publicación" hay un botón 🎤 **"Contalo con tu voz"**. El usuario graba un audio libre ("Perdí a mi perrita café, se llama Luna, es chiquita, se escapó ayer cerca del mercado campesino, mi número es…").
- La Edge Function `ai-voice-to-pet` manda el audio a Gemini y recibe los campos estructurados (nombre, especie, estado, descripción, ubicación escrita, teléfono, fecha), que prellenan el formulario.
- Se puede combinar con A: la foto aporta la descripción física y la voz aporta el contexto.
- Está pensado para personas mayores y para quien escribe con dificultad. El pitch lo cuenta como **accesibilidad**.

#### I. Anti-estafa y moderación con IA
- **Aviso de estafa:** antes de abrir WhatsApp desde una publicación de perdida o encontrada aparece un aviso breve: "Nunca pagues por adelantado para recuperar una mascota. Pedí una foto o un video actual." Tiene la opción "No volver a mostrar".
- **Revisión automática de publicaciones:** al publicar, `ai-moderate` revisa la foto y el texto: si es foto de stock o de internet, si el contenido no tiene que ver con mascotas, si hay pedidos de dinero o datos sospechosos, si hay spam. El resultado es `ok | review | block`. Con `review`, la publicación queda visible pero entra a la cola de moderación; con `block`, no se publica y se le explica el motivo al usuario.
- Botón **"Reportar publicación"** en el detalle, con motivos predefinidos. Si una publicación junta 3 reportes, se oculta hasta que un admin la revise.

#### Verificación: revisión manual asistida por IA
Sigue siendo una persona la que aprueba, pero la IA le deja el trabajo hecho.
- **Solicitud:** el usuario manda teléfono, ciudad, un motivo opcional y, si quiere, un enlace a una red social. Se exige perfil completo.
- **Pre-análisis con IA (`ai-review-verification`):** evalúa la coherencia del perfil, el historial de publicaciones y reportes, y las señales de riesgo. Devuelve un **semáforo** (verde, amarillo o rojo) y un **resumen de una línea** ("Perfil completo, 2 publicaciones coherentes, sin reportes").
- **Panel admin `/admin`:** una sola cola con **solicitudes de verificación**, **publicaciones en revisión** y **reportes**. Por defecto se ordena con lo de mayor riesgo y más antiguo primero. Cada ítem muestra el semáforo y el resumen de la IA, y se aprueba o rechaza con **un toque**; al rechazar se elige un motivo de una lista.
- El usuario recibe la resolución en el centro de notificaciones y por push.
- **La regla no cambia:** solo los usuarios verificados publican, y lo hace cumplir RLS. La excepción son los avistamientos (D), que no son publicaciones.

### Nivel 3 — Visión (en la demo tiene que funcionar, aunque no esté pulido al 100%)

#### J. Placa QR "Roquito ID"
- En el perfil, **"Mis mascotas"** permite registrar una mascota **antes de que se pierda**, con estado `home` (en casa). Estas mascotas no aparecen en el feed.
- Cada una tiene un **código corto** y un **QR imprimible** en formato placa o etiqueta para el collar, que se descarga como PNG o PDF.
- Escanear el QR abre `/id/:code`, una página pública que no pide cuenta, con la foto, el nombre y el botón **"Encontré a esta mascota"**. Ese botón comparte la ubicación y avisa al dueño al instante con un push y un botón para llamarlo o escribirle por WhatsApp. El teléfono del dueño nunca se muestra en la página: el contacto pasa por la notificación.
- Si se pierde, la mascota se convierte en una publicación con **un toque** ("Se perdió") que reutiliza todos los datos, las fotos y el embedding, y dispara al instante la alerta vecinal (C) y el matching (B). Es la mejor manera de mostrar que la app también previene.

#### K. Refugios y veterinarias aliadas
- Tipo de cuenta **organización** (`shelter` o `vet`), con nombre, dirección, horario, teléfono, ubicación y logo. Se verifica por el mismo panel admin y lleva una insignia de "Refugio aliado" o "Veterinaria aliada".
- Página de organización con su lista de mascotas en adopción. En Inicio, el chip "Adopción" puede filtrarse por refugio.
- En el mapa (E), las veterinarias aliadas aparecen como **"Puntos seguros"**: lugares donde se puede dejar o escanear una mascota encontrada.

## 4. Modo demo (a prueba de fallos)

- **Datos semilla realistas de Tarija:** unas 30 publicaciones en barrios reales (El Molino, San Roque, Mercado Campesino, Las Panosas…), con fotos, avistamientos, un par de historias de reencuentro, 2 refugios y 3 veterinarias. El contador de impacto empieza en un número creíble.
- **Cuentas de demo ya verificadas** (dueña, vecino y admin), con ubicaciones que caen dentro del radio de alerta entre sí.
- Un botón **"Reiniciar demo"** en `/admin`, solo para admins, borra lo que se creó durante la demo y restaura la semilla, para ensayar el guion las veces que haga falta.
- **Precalentar la IA:** el "Roquito" de la demo ya tiene descriptor y embedding guardados, así el paso 4 depende de una sola llamada.
- **Respaldos:** si falla el push, entra el centro de notificaciones por Realtime (C). Si falla la red del evento, se usa un hotspot del celular. Además se graba un video de respaldo del guion completo.

## 5. Modelo de datos (cambios sobre la base)

```
profiles
  + account_type ('person'|'shelter'|'vet') default 'person'
  + org_name, org_address, org_hours, logo_url            -- solo organizaciones
  + home_lat, home_lng, alerts_enabled bool default true, alert_radius_km int default 3
  + role ('user'|'admin') default 'user'
  (verification_status se mantiene)

pets
  ~ status ('home'|'adoption'|'lost'|'found'|'resolved')  -- 'home' = Roquito ID
  + photos text[]                    -- hasta 4; photo_url = photos[1]
  + ai_description jsonb
  + embedding vector(768)            -- pgvector
  + moderation_status ('ok'|'review'|'block'|'hidden') default 'ok'
  + id_code text unique              -- código corto para el QR
  + resolution_type ('reunited_roquito'|'reunited_other'|'adopted'|'other')
  + resolved_at, reunion_photo_url, reunion_story
  + lost_at timestamptz

matches
  id, lost_pet_id → pets, found_pet_id → pets (nullable si viene de búsqueda suelta),
  score int, reasons text[], status ('pending'|'confirmed'|'dismissed'), created_at
  unique (lost_pet_id, found_pet_id)

sightings
  id, pet_id → pets, reporter_id → profiles (nullable), reporter_name, reporter_phone,
  photo_url, lat, lng, note, seen_at, ai_confidence int, created_at

notifications
  id, user_id → profiles, type ('match'|'nearby_lost'|'sighting'|'qr_scan'|'verification'|'moderation'),
  title, body, pet_id, match_id, read_at, created_at

push_subscriptions
  id, user_id → profiles, subscription jsonb (web push), created_at

reports
  id, pet_id → pets, reporter_id → profiles, reason, notes, status ('open'|'resolved'), created_at

verification_requests
  id, user_id, status, notes, social_link, ai_risk ('green'|'yellow'|'red'), ai_summary,
  reviewed_by, reject_reason, created_at, reviewed_at
```

**RLS (resumen):**
- Lectura pública de `pets` con status distinto de `home` y `moderation_status` en (`ok`, `review`).
- Las mascotas `home` las lee solo el dueño; `/id/:code` las expone a través de una función que devuelve solo foto y nombre.
- `pets` acepta insert, update y delete solo si `owner_id = auth.uid()` y el usuario está verificado. Las mascotas `home` las puede crear cualquier usuario logueado.
- En `sightings` puede insertar cualquiera, incluso anónimo, con límite de frecuencia; leen el dueño de la mascota y el público.
- `notifications` y `push_subscriptions` solo las ve su propio usuario. `reports` lo inserta cualquier usuario logueado.
- `/admin` y la escritura de `verification_requests.status` y `moderation_status` quedan reservadas a `role = 'admin'`.

## 6. IA y backend (Edge Functions de Supabase)

| Función | Entrada | Salida | La usan |
|---|---|---|---|
| `ai-describe-pet` | imagen(es) | `ai_description` JSON | A, B, J |
| `ai-embed` | descriptor | embedding (Gemini embeddings) | A, B, J |
| `ai-match` | pet_id **o** imagen suelta | top N `{pet_id, score, reasons}` | B, D |
| `ai-voice-to-pet` | audio | campos del formulario JSON | H |
| `ai-moderate` | imagen(es) + texto | `ok/review/block` + motivo | I |
| `ai-review-verification` | user_id | semáforo + resumen | Verificación |
| `notify` | evento | push web + fila en `notifications` | B, C, D, J, Verificación |

- Gemini (multimodal: imagen y audio) se llama **siempre con salida JSON estructurada** (response schema), para no tener que parsear texto libre.
- Los disparadores van por **database webhooks / triggers** sobre `pets` y `sightings`, así el cliente no orquesta nada.
- Las distancias se calculan con haversine en SQL, o con PostGIS si ya está disponible. Con el volumen de Tarija no hace falta nada más.
- El mapa usa **Google Maps** (JS API).

## 7. Orden de implementación (por dependencias, no por tiempo)

1. Base (§2): IA en el servidor, editar, borrar y resolver, PWA, multi-foto con compresión, login.
2. A: descriptor y embedding al publicar.
3. B: matching bidireccional, más `notifications` con Realtime y la tabla `push_subscriptions` con `notify`.
4. C y E: alerta vecinal y mapa en vivo.
5. D: avistamientos y rastro.
6. G: resolver con resultado, celebración y `/impacto`.
7. F: afiche y estado.
8. I y Verificación: moderación con IA, reportes, aviso de estafa y panel `/admin`.
9. H: reportar hablando.
10. J: Roquito ID con QR.
11. K: organizaciones y puntos seguros.
12. Modo demo (§4): semilla, cuentas, reinicio y ensayo del guion completo.

## 8. Criterios de aceptación

**Guion (§1.1):** se ejecuta completo, con dos celulares reales, sin tocar la base a mano y sin configurar ninguna key en el cliente.

**Por feature:**
- **A:** con una foto real de un perro, el formulario queda prellenado con especie, colores, tamaño y descripción con señas. Si la IA falla, se puede publicar a mano.
- **B:** publicar una "Encontrada" con otra foto del mismo perro que una "Perdida" genera un match de 70 o más, con razones, y notifica a los dos dueños. "Buscar con IA" devuelve hasta 3 resultados ordenados. "No es" impide que ese match se vuelva a notificar.
- **C:** un usuario a menos de 3 km recibe el push (o la notificación en la app) en los segundos siguientes a la publicación de una perdida. Uno a 10 km no la recibe.
- **D:** un visitante sin cuenta puede reportar un avistamiento. El dueño recibe la notificación y el rastro se ve en el detalle.
- **E:** el mapa muestra pines por estado y una publicación nueva aparece sin recargar la página.
- **F:** se generan la imagen 1080×1920 y el PDF A4, con un QR que abre la publicación.
- **G:** resolver como "Volvió a casa gracias a Roquito" incrementa el contador de `/impacto` y muestra la celebración.
- **H:** un audio con nombre, especie, zona y teléfono prellena esos campos.
- **I:** una foto de stock o un texto que pide dinero termina en `review` o `block`. Con 3 reportes, la publicación se oculta.
- **Verificación:** la solicitud llega a `/admin` con semáforo y resumen, y se aprueba con un toque. RLS impide publicar a un usuario no verificado aunque intente saltarse la interfaz.
- **J:** escanear el QR sin cuenta y tocar "Encontré a esta mascota" notifica al dueño con la ubicación. "Se perdió" crea la publicación y dispara C y B.
- **K:** un refugio verificado aparece con su insignia y su lista de adopción. Las veterinarias aparecen como puntos seguros en el mapa.
- **Modo demo:** "Reiniciar demo" deja la semilla intacta y el guion se puede repetir.

## 9. Fuera de alcance

- Verificación por OTP (WhatsApp o SMS): agrega fricción y no suma a la demo.
- Chat interno: el contacto se hace por WhatsApp, que es lo que la gente ya usa.
- App nativa en las tiendas: alcanza con la PWA instalable.
- Pagos, donaciones y recompensas dentro de la app.
