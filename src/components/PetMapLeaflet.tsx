// Solo web. Se carga de forma diferida desde PetMap.tsx (nunca en SSR ni en jest).
import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.css';
import 'react-leaflet-cluster/dist/assets/MarkerCluster.Default.css';
import { MapContainer, Marker, Polyline, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { PIN_COLOR, type Pin } from '@/lib/mapPins';
import { TARIJA_CENTER } from '@/lib/constants';
import { theme } from '@/theme';
import type { LatLng } from '@/types';
import type { PetMapProps } from './PetMap.types';

const CSS = `
@keyframes roquito-pulse { 0% { box-shadow: 0 0 0 0 var(--pc); transform: scale(1);} 70% { box-shadow: 0 0 0 22px transparent; transform: scale(1.25);} 100% { box-shadow: 0 0 0 0 transparent; transform: scale(1);} }
.roquito-icon { background: transparent; border: 0; }
.roquito-pin { display:flex; align-items:center; justify-content:center; color:#111; font: 700 12px sans-serif; width: 22px; height: 22px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.35); cursor: pointer; box-sizing: border-box; }
.roquito-pin.is-new, .roquito-photo.is-new { animation: roquito-pulse 1s ease-out 3; }
.roquito-photo { width: 50px; height: 50px; border-radius: 50%; border: 4px solid; background: #F6F4F1 center/cover; box-shadow: 0 4px 10px rgba(20,20,20,.35); position: relative; display:flex; align-items:center; justify-content:center; box-sizing: border-box; cursor: pointer; transition: transform .2s cubic-bezier(.16,1,.3,1); }
.roquito-photo:after { content:""; position:absolute; left:50%; top:100%; margin-left:-7px; width:14px; height:20px; background: var(--pc); clip-path: polygon(0 0,100% 0,100% 100%,50% 72%,0 100%); }
.roquito-photo.sel { transform: scale(1.22) translateY(-4px); }
.leaflet-container { font-family: "Atkinson Hyperlegible Next", system-ui, sans-serif; background: #ECEAE6; }
.leaflet-tile-pane { filter: grayscale(1) contrast(1.05) brightness(1.06); }
.marker-cluster div { background: #141414 !important; color: #fff; font: 800 14px "Bricolage Grotesque", system-ui, sans-serif; }
.marker-cluster { background: rgba(200,0,110,.35) !important; }
`;

const PAW =
  '<svg width="22" height="22" viewBox="0 0 512 512" fill="#fff"><ellipse cx="256" cy="330" rx="104" ry="86"/><ellipse cx="140" cy="236" rx="38" ry="52"/><ellipse cx="216" cy="168" rx="38" ry="54"/><ellipse cx="296" cy="168" rx="38" ry="54"/><ellipse cx="372" cy="236" rx="38" ry="52"/></svg>';

// La URL va dentro de url('…') en un atributo style="…": se escapan comillas y paréntesis.
const esc = (s: string) => encodeURI(s).replace(/['"()]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

function pinIcon(p: Pin, selected: boolean) {
  const c = PIN_COLOR[p.kind];
  // Puntos pequeños: avistamientos y marcadores numerados (rastro, selector de ubicación).
  if (p.kind === 'sighting' || p.label !== undefined) {
    return L.divIcon({
      className: 'roquito-icon',
      html: `<div class="roquito-pin${p.isNew ? ' is-new' : ''}" style="background:${c};--pc:${c}">${p.label ?? ''}</div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });
  }
  // Pin con la foto de la mascota; el borde lleva el color del estado.
  const bg = p.photo ? `background-image:url('${esc(p.photo)}');` : `background:${c};`;
  return L.divIcon({
    className: 'roquito-icon',
    html: `<div class="roquito-photo${p.isNew ? ' is-new' : ''}${selected ? ' sel' : ''}" style="${bg}border-color:${c};--pc:${c}">${p.photo ? '' : PAW}</div>`,
    iconSize: [50, 70],
    iconAnchor: [25, 70],
  });
}

function PinMarker({ pin, selected, onPinPress }: { pin: Pin; selected: boolean; onPinPress: (p: Pin) => void }) {
  const icon = useMemo(() => pinIcon(pin, selected), [pin.kind, pin.isNew, pin.label, pin.photo, selected]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Marker
      position={[pin.lat, pin.lng]}
      icon={icon}
      title={pin.title}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{ click: () => onPinPress(pin) }}
    />
  );
}

function ClickHandler({ onMapPress }: { onMapPress?: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onMapPress?.({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function Recenter({ center }: { center?: LatLng }) {
  const map = useMap();
  useEffect(() => {
    if (center) map.setView([center.lat, center.lng], 15);
  }, [map, center]);
  return null;
}

/** Leaflet calcula mal el tamaño si el contenedor cambia después de montar. */
function FixSize() {
  const map = useMap();
  useEffect(() => {
    const t = setTimeout(() => map.invalidateSize(), 200);
    return () => clearTimeout(t);
  }, [map]);
  return null;
}

export default function PetMapLeaflet({ pins, center, onPinPress, polyline, onMapPress, zoom, selectedId }: PetMapProps) {
  const initial = useMemo(() => center ?? TARIJA_CENTER, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // isolation: los z-index internos de Leaflet (400+) no tapan lo que flota encima del mapa.
    <div style={{ width: '100%', height: '100%', position: 'relative', zIndex: 0, isolation: 'isolate' }}>
      <style>{CSS}</style>
      <MapContainer center={[initial.lat, initial.lng]} zoom={zoom ?? 14} style={{ width: "100%", height: "100%" }} scrollWheelZoom zoomControl={false}>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="© OpenStreetMap"
          maxZoom={19}
        />
        <MarkerClusterGroup chunkedLoading maxClusterRadius={40}>
          {pins.map((p) => <PinMarker key={p.id} pin={p} selected={p.id === selectedId} onPinPress={onPinPress} />)}
        </MarkerClusterGroup>
        {polyline && polyline.length > 1 ? (
          <Polyline positions={polyline.map((l) => [l.lat, l.lng] as [number, number])} pathOptions={{ color: theme.colors.sighting, weight: 4, opacity: 0.9 }} />
        ) : null}
        <ClickHandler onMapPress={onMapPress} />
        <Recenter center={center} />
        <FixSize />
      </MapContainer>
    </div>
  );
}
