# hackathon-gdg

## Desarrollo

Requisitos: Node, npm y Docker (para Supabase local).

```bash
npm install
cp .env.example .env      # completar con la URL y la anon key de `npm run db:start`
npm run db:start          # levanta Supabase local
npm run web               # app web en modo desarrollo
npm test                  # tests unitarios (Jest)
```

Para las funciones de borde, copiar las variables de `.env.example` marcadas como "Funciones" a `supabase/.env.local` y correr `npm run fn:serve`.

Login con Google: en `supabase/config.toml` cambiar `[auth.external.google] enabled = true` y definir `GOOGLE_CLIENT_ID` y `GOOGLE_SECRET` en el entorno antes de `npm run db:start`. Por defecto está deshabilitado (el botón sigue visible en la UI).

## Despliegue

Requiere cuenta de Vercel y un proyecto de Supabase en la nube (credenciales propias; estos comandos no se ejecutan en CI).

```bash
# 1. Base de datos y funciones (Supabase)
npx supabase login
npx supabase link --project-ref <PROJECT_REF>
npx supabase db push
npx supabase functions deploy
npx supabase secrets set GEMINI_API_KEY=... \
  VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:tu@correo \
  APP_URL=https://<tu-app>.vercel.app
# No definir AI_MOCK en producción (usa Gemini real).

# 2. Web (Vercel): vercel.json ya define build (expo export -p web), salida dist/ y rewrite SPA a /index.html
npx vercel --prod
```

Variables de entorno en Vercel (Project Settings, todas públicas): `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`, `EXPO_PUBLIC_VAPID_PUBLIC_KEY`.
Para login con Google, habilitarlo en el panel de Supabase (Auth > Providers) y agregar la URL de Vercel a las Redirect URLs.

## Demo

Guion de reencuentro (2 celulares o 2 ventanas; usuarios de la semilla, contraseña `roquito123`):

1. Dueña (`duena@roquito.dev`): `/create-pet`, sube una foto, aparece "✨ sugerido por IA", pone nombre, estado Perdida, GPS y publica.
2. Vecino (`vecino@roquito.dev`, a ~0.6 km): le llega "🚨 Se perdió {nombre}…" en la campana.
3. Vecino: abre la publicación, toca "Lo vi aquí" y envía el aviso. La dueña recibe "Alguien vio a {nombre}".
4. Vecino: "Buscar con IA", sube la foto, ve el % de coincidencia y toca "Contactar al dueño" (abre WhatsApp).
5. Dueña: recibe "¡Encontraron a {nombre}!", toca "¡Es mi mascota!" y elige "Volvió a casa gracias a Roquito": la publicación muestra "¡Volvió a casa!".

Prueba automatizada del guion (Chromium, IA simulada):

```bash
npm run db:reset
npm run fn:serve          # con AI_MOCK=1 en supabase/.env.local
npm run web               # en otra terminal (sin CI=1: con CI Metro no recarga y sirve un bundle viejo)
npm run e2e               # E2E_PORT=8083 si la web corre en otro puerto (por defecto 8081)
```

Primera vez: `npx playwright install chromium`. Hacer `npm run db:reset` antes de cada corrida.
