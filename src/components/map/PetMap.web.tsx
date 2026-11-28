import { useEffect, useRef } from 'react';
import { STATUS_COLOR } from '@/lib/labels';
import { TARIJA_CENTER } from '@/lib/constants';
import type { PetMapProps } from './types';

const LEAFLET_JS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
const LEAFLET_CSS = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';

let loader: Promise<any> | null = null;
/** Carga Leaflet por CDN una sola vez (sin dependencia en package.json). */
function loadLeaflet(): Promise<any> {
  const w = window as any;
  if (w.L) return Promise.resolve(w.L);
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET_CSS;
      document.head.appendChild(css);
      const style = document.createElement('style');
      style.textContent = `
        .rq-pin{width:52px;height:52px;border-radius:50%;border:4px solid;background:#F3EBE2 center/cover;box-shadow:0 3px 8px rgba(0,0,0,.3);position:relative;display:flex;align-items:center;justify-content:center;transition:transform .15s}
        .rq-pin:after{content:"";position:absolute;left:50%;bottom:-11px;margin-left:-7px;border:7px solid transparent;border-top:9px solid;border-top-color:inherit;border-bottom:0}
        .rq-pin.sel{transform:scale(1.3);z-index:1000;box-shadow:0 0 0 7px rgba(242,107,29,.28),0 3px 8px rgba(0,0,0,.3)}
        .leaflet-container{font-family:system-ui,sans-serif;background:#EADFCF}
        .leaflet-div-icon{background:none;border:0}
        .leaflet-tile-pane{filter:saturate(.55) sepia(.18) brightness(1.04)}
      `;
      document.head.appendChild(style);
      const script = document.createElement('script');
      script.src = LEAFLET_JS;
      script.onload = () => resolve((window as any).L);
      script.onerror = () => reject(new Error('No se pudo cargar el mapa'));
      document.head.appendChild(script);
    });
  }
  return loader;
}

function pinElement(pet: PetMapProps['pets'][number], selected: boolean): HTMLElement {
  const el = document.createElement('div');
  el.className = 'rq-pin' + (selected ? ' sel' : '');
  const color = STATUS_COLOR[pet.status];
  el.style.borderColor = color;
  el.style.borderTopColor = color;
  if (pet.cover_url) {
    el.style.backgroundImage = `url("${encodeURI(pet.cover_url)}")`;
  } else {
    el.style.background = color;
    el.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 512 512" fill="#fff"><ellipse cx="256" cy="330" rx="104" ry="86"/><ellipse cx="140" cy="236" rx="38" ry="52"/><ellipse cx="216" cy="168" rx="38" ry="54"/><ellipse cx="296" cy="168" rx="38" ry="54"/><ellipse cx="372" cy="236" rx="38" ry="52"/></svg>';
  }
  return el;
}

/** Mapa de Tarija con un pin-foto por mascota (borde = color del estado). Solo web. */
export default function PetMap({ pets, selectedId, onSelect }: PetMapProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const state = useRef<{ L: any; map: any; layer: any } | null>(null);
  const fitted = useRef(false);
  const latest = useRef({ pets, selectedId, onSelect });
  useEffect(() => {
    latest.current = { pets, selectedId, onSelect };
  });

  function render() {
    const st = state.current;
    if (!st) return;
    const { L, map, layer } = st;
    const { pets: list, selectedId: sel, onSelect: pick } = latest.current;
    layer.clearLayers();
    const pts: [number, number][] = [];
    for (const p of list) {
      if (p.lat === null || p.lng === null) continue;
      pts.push([p.lat, p.lng]);
      const icon = L.divIcon({
        html: pinElement(p, p.id === sel),
        className: '',
        iconSize: [52, 52],
        iconAnchor: [26, 60],
      });
      L.marker([p.lat, p.lng], { icon, zIndexOffset: p.id === sel ? 1000 : 0 })
        .on('click', () => pick(p.id))
        .addTo(layer);
    }
    if (!fitted.current && pts.length > 0) {
      fitted.current = true;
      map.fitBounds(pts, { paddingTopLeft: [40, 250], paddingBottomRight: [40, 330], maxZoom: 16 });
    }
  }

  useEffect(() => {
    let dead = false;
    loadLeaflet().then((L) => {
      if (dead || !host.current || state.current) return;
      const map = L.map(host.current, { zoomControl: false, attributionControl: true }).setView(
        [TARIJA_CENTER.lat, TARIJA_CENTER.lng],
        14,
      );
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '© OpenStreetMap',
      }).addTo(map);
      map.on('click', () => latest.current.onSelect(null));
      state.current = { L, map, layer: L.layerGroup().addTo(map) };
      render();
    });
    return () => {
      dead = true;
      state.current?.map.remove();
      state.current = null;
      fitted.current = false;
    };
  }, []);

  useEffect(() => {
    render();
    const st = state.current;
    const p = pets.find((x) => x.id === selectedId);
    if (st && p && p.lat !== null && p.lng !== null) st.map.panTo([p.lat, p.lng], { animate: true });
  }, [pets, selectedId]);

  return <div ref={host} style={{ position: 'absolute', inset: 0, zIndex: 0 }} />;
}
