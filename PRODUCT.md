# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Primary design target: the GDG hackathon jury.** They watch a live 2-minute demo: two real phones on stage plus the app mirrored on a projector. The design must land at projector scale and read instantly from across a room.
- **Owner who just lost a pet** in Tarija: stressed, on the street, phone in hand, needs to publish in ~30 seconds and be reachable.
- **Neighbor who helps**: receives a nearby alert, sees an animal on the street, reports "Lo vi aquí" or searches with a photo, often without an account.

## Product Purpose

Roquito exists so that no pet in Tarija (Bolivia) goes without getting home. It turns a lost-pet report into a city-wide, real-time search: AI fills the report from a photo, neighbors within a radius get alerted, sightings build a trail on the map, and AI matching connects found animals with their owners. Success is a reunion end to end in under two minutes on stage, and the impact counter going up.

## Positioning

Not a classifieds board of pet posts: a live neighborhood search network for one city. The mechanisms a generic pet app cannot claim together: photo-to-report AI, bidirectional AI matching with reasons and a percentage, radius alerts to neighbors, and a sightings trail on a live map of Tarija.

## Operating Context

- Demo script (acceptance criterion): owner photographs "Roquito" → AI fills the form → published as Lost → neighbor gets "🚨 Se perdió un perro a 800 m de ti" and the pin appears live on the map → neighbor taps "Lo vi aquí" with photo + location → later "Buscar con IA" returns "93% de coincidencia: es Roquito" with reasons → owner's phone: "¡Encontraron a Roquito!" → WhatsApp with prefilled message → "Ya volvió a casa" → celebration and impact counter.
- Real places: El Molino, San Roque, Mercado Campesino, Las Panosas. Contact happens on WhatsApp, which is what people already use.
- Installable PWA on phones; Spanish (Bolivia) only.

## Capabilities and Constraints

- Stack: Expo / React Native Web + Supabase (Postgres, Realtime, Edge Functions) + Gemini, deployed on Vercel. Map is Leaflet + OpenStreetMap (no Google key).
- Built: AI-assisted publish (A), bidirectional matching + "Buscar con IA" + match screen (B), radius alerts + in-app notification center (C), sightings with trail (D), live map (E), edit/delete/resolve, multi-photo.
- Not yet built (P2/P3 plans): poster generator (F), impact counter and `/impacto` (G), voice report (H), anti-scam and moderation + `/admin` (I), QR "Roquito ID" (J), shelters and vets (K).
- Statuses: Perdida (lost), Encontrada (found), En adopción (adoption), Resuelta (resolved), plus sightings (avistamientos). Only verified users publish; sightings work without an account.

## Brand Commitments

- The name **"Roquito"** is binding. Everything visual (logo, colors, type) is open to replacement (decided 2026-11-28).
- Must not feel cold or corporate, and must not look like a generic template (rounded cards, chips and soft shadows like any pet app).

## Evidence on Hand

- Seed data with realistic Tarija neighborhoods and demo accounts (`supabase/seed.sql`); pet photos are placeholders from dog.ceo.
- No real reunion stories, testimonials, partner shelters or impact numbers exist yet: do not fabricate them; any demo number must be labeled as demo data.

## Product Principles

1. The reunion is the product: every screen should move someone one step closer to bringing an animal home.
2. Seconds matter: the most urgent action on each screen is reachable without scrolling.
3. Show the city: place, distance and neighborhood are first-class information, not metadata.
4. AI never blocks: it suggests and explains (percentages, reasons); the person decides.
5. Hope over alarm: urgency without panic.

## Accessibility & Inclusion

Designed for older people and anyone who struggles to type (voice report, large targets). Must read at projector distance during the demo. Spanish copy in local register ("Lo vi aquí", "Contalo con tu voz").
