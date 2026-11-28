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
