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
