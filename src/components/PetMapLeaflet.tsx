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
.roquito-pin.is-new { animation: roquito-pulse 1s ease-out 3; }
`;

function pinIcon(p: Pin) {
  const c = PIN_COLOR[p.kind];
  return L.divIcon({
    className: 'roquito-icon',
    html: `<div class="roquito-pin${p.isNew ? ' is-new' : ''}" style="background:${c};--pc:${c}">${p.label ?? ''}</div>`,
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  });
}

function PinMarker({ pin, onPinPress }: { pin: Pin; onPinPress: (p: Pin) => void }) {
  const icon = useMemo(() => pinIcon(pin), [pin.kind, pin.isNew, pin.label]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Marker
      position={[pin.lat, pin.lng]}
      icon={icon}
      title={pin.title}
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

export default function PetMapLeaflet({ pins, center, onPinPress, polyline, onMapPress, zoom }: PetMapProps) {
  const initial = useMemo(() => center ?? TARIJA_CENTER, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div style={{ width: '100%', height: '100%' }}>
      <style>{CSS}</style>
      <MapContainer center={[initial.lat, initial.lng]} zoom={zoom ?? 14} style={{ width: '100%', height: '100%' }} scrollWheelZoom>
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution="© OpenStreetMap"
          maxZoom={19}
        />
        <MarkerClusterGroup chunkedLoading maxClusterRadius={40}>
          {pins.map((p) => <PinMarker key={p.id} pin={p} onPinPress={onPinPress} />)}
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
