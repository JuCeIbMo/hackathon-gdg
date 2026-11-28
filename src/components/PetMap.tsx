/// <reference types="google.maps" />
import { useEffect, useMemo, useRef } from 'react';
import { APIProvider, AdvancedMarker, Map, useMap } from '@vis.gl/react-google-maps';
import { MarkerClusterer } from '@googlemaps/markerclusterer';
import { PIN_COLOR, type Pin } from '@/lib/mapPins';
import { TARIJA_CENTER } from '@/lib/constants';
import { theme } from '@/theme';
import type { LatLng } from '@/types';
import type { PetMapProps } from './PetMap.types';

export type { PetMapProps };

const CSS = `
@keyframes roquito-pulse { 0% { box-shadow: 0 0 0 0 var(--pc); transform: scale(1);} 70% { box-shadow: 0 0 0 22px transparent; transform: scale(1.25);} 100% { box-shadow: 0 0 0 0 transparent; transform: scale(1);} }
.roquito-pin { display:flex; align-items:center; justify-content:center; color:#111; font: 700 12px sans-serif; width: 22px; height: 22px; border-radius: 50%; border: 3px solid #fff; box-shadow: 0 2px 6px rgba(0,0,0,.35); cursor: pointer; }
.roquito-pin.is-new { animation: roquito-pulse 1s ease-out 3; }
`;

function Markers({ pins, onPinPress }: { pins: Pin[]; onPinPress: (p: Pin) => void }) {
  const map = useMap();
  const clusterer = useRef<MarkerClusterer | null>(null);
  const markers = useRef<Record<string, google.maps.marker.AdvancedMarkerElement>>({});

  useEffect(() => {
    if (!map) return;
    clusterer.current = new MarkerClusterer({ map });
    return () => clusterer.current?.clearMarkers();;
  }, [map]);

  // Re-sincroniza el clusterer con los marcadores actuales.
  const sync = () => {
    clusterer.current?.clearMarkers();
    clusterer.current?.addMarkers(Object.values(markers.current));
  };
  useEffect(sync, [pins, map]);

  const setRef = (id: string) => (m: google.maps.marker.AdvancedMarkerElement | null) => {
    if (m) markers.current[id] = m;
    else delete markers.current[id];
  };

  return (
    <>
      {pins.map((p) => (
        <AdvancedMarker key={p.id} position={{ lat: p.lat, lng: p.lng }} ref={setRef(p.id)} onClick={() => onPinPress(p)} title={p.title}>
          <div
            className={`roquito-pin${p.isNew ? ' is-new' : ''}`}
            style={{ background: PIN_COLOR[p.kind], ['--pc' as string]: PIN_COLOR[p.kind] }}
          >{p.label ?? null}</div>
        </AdvancedMarker>
      ))}
    </>
  );
}

function Trail({ path }: { path: LatLng[] }) {
  const map = useMap();
  useEffect(() => {
    if (!map || path.length < 2) return;
    const line = new google.maps.Polyline({
      path, map, strokeColor: theme.colors.sighting, strokeOpacity: 0.9, strokeWeight: 4,
    });
    return () => line.setMap(null);
  }, [map, path]);
  return null;
}

function Recenter({ center }: { center?: LatLng }) {
  const map = useMap();
  useEffect(() => {
    if (map && center) {
      map.panTo(center);
      map.setZoom(15);
    }
  }, [map, center]);
  return null;
}

export function PetMap({ pins, center, onPinPress, polyline, onMapPress, zoom }: PetMapProps) {
  const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
  const initial = useMemo(() => center ?? TARIJA_CENTER, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <APIProvider apiKey={key}>
      <style>{CSS}</style>
      <Map
        mapId="DEMO_MAP_ID"
        style={{ width: '100%', height: '100%' }}
        defaultCenter={initial}
        defaultZoom={zoom ?? 14}
        onClick={(e) => { const ll = e.detail.latLng; if (ll && onMapPress) onMapPress({ lat: ll.lat, lng: ll.lng }); }}
        gestureHandling="greedy"
        disableDefaultUI
        zoomControl
      >
        <Markers pins={pins} onPinPress={onPinPress} />
        {polyline && polyline.length > 1 ? <Trail path={polyline} /> : null}
        <Recenter center={center} />
      </Map>
    </APIProvider>
  );
}
