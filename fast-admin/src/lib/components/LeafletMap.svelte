<script lang="ts">
  import { onMount } from 'svelte';
  import type { LatLng } from '$lib/geo';

  export interface MapMarker {
    id: string;
    lat: number;
    lng: number;
    kind: 'ZEM' | 'TAXI_STANDARD' | 'TAXI_COMFORT' | 'SOS' | 'PICKUP' | 'DROPOFF' | 'LANDMARK' | 'RIDE_SEARCH';
    label: string;
    sublabel?: string;
    bearing?: number;
  }

  export interface MapPolygon {
    id: string;
    name: string;
    zoneType: 'SERVICE_AREA' | 'SURGE' | 'RESTRICTED' | 'FIXED_FARE' | 'DRAFT';
    rings: LatLng[][];
  }

  interface Props {
    center?: LatLng;
    zoom?: number;
    heightClass?: string;
    markers?: MapMarker[];
    polylines?: Array<{ id: string; points: LatLng[]; color?: string }>;
    polygons?: MapPolygon[];
    draftPolygon?: LatLng[];
    interactiveClick?: boolean;
    onMapClick?: (pt: LatLng) => void;
    fitToData?: boolean;
  }

  let {
    center = { lat: 6.3703, lng: 2.3912 },
    zoom = 13,
    heightClass = 'h-[440px]',
    markers = [],
    polylines = [],
    polygons = [],
    draftPolygon = [],
    interactiveClick = false,
    onMapClick,
    fitToData = false
  }: Props = $props();

  let containerEl: HTMLDivElement | undefined = $state();
  let mapInstance: import('leaflet').Map | null = null;
  let leafletRef: typeof import('leaflet') | null = null;
  let markerLayer: import('leaflet').LayerGroup | null = null;
  let vectorLayer: import('leaflet').LayerGroup | null = null;

  function escapeHtml(input: string): string {
    return input
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function makeMarkerIcon(L: typeof import('leaflet'), m: MapMarker) {
    if (m.kind === 'ZEM') {
      const rot = Number.isFinite(m.bearing) ? m.bearing : 0;
      return L.divIcon({
        className: 'fast-map-pin',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="transform:rotate(${rot}deg);width:28px;height:28px;border-radius:9999px;background:#FFB300;border:2px solid #111827;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;color:#111827;box-shadow:0 2px 6px rgba(0,0,0,0.2);">Z</div>`
      });
    }
    if (m.kind === 'TAXI_STANDARD' || m.kind === 'TAXI_COMFORT') {
      const bg = m.kind === 'TAXI_COMFORT' ? '#111827' : '#374151';
      return L.divIcon({
        className: 'fast-map-pin',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        html: `<div style="width:28px;height:28px;border-radius:8px;background:${bg};border:2px solid #FFB300;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;color:#FFB300;box-shadow:0 2px 6px rgba(0,0,0,0.22);">T</div>`
      });
    }
    if (m.kind === 'SOS') {
      return L.divIcon({
        className: 'fast-map-pin',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: `<div style="width:34px;height:34px;border-radius:9999px;background:#DC2626;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:10px;color:#FFFFFF;box-shadow:0 2px 10px rgba(220,38,38,0.5);">SOS</div>`
      });
    }
    if (m.kind === 'RIDE_SEARCH') {
      return L.divIcon({
        className: 'fast-map-pin',
        iconSize: [22, 22],
        iconAnchor: [11, 11],
        html: `<div style="width:22px;height:22px;border-radius:9999px;background:#F97316;border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.25);"></div>`
      });
    }
    if (m.kind === 'PICKUP') {
      return L.divIcon({
        className: 'fast-map-pin',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#059669;border:2px solid #FFFFFF;color:#FFF;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">A</div>`
      });
    }
    if (m.kind === 'DROPOFF') {
      return L.divIcon({
        className: 'fast-map-pin',
        iconSize: [24, 24],
        iconAnchor: [12, 12],
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#111827;border:2px solid #FFB300;color:#FFF;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;">B</div>`
      });
    }
    return L.divIcon({
      className: 'fast-map-pin',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div style="width:20px;height:20px;border-radius:9999px;background:#2563EB;border:2px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.25);"></div>`
    });
  }

  function zoneStyle(zoneType: MapPolygon['zoneType']) {
    switch (zoneType) {
      case 'SERVICE_AREA':
        return { color: '#059669', fillColor: '#059669', fillOpacity: 0.08, weight: 2 };
      case 'SURGE':
        return { color: '#F97316', fillColor: '#F97316', fillOpacity: 0.18, weight: 2 };
      case 'RESTRICTED':
        return { color: '#DC2626', fillColor: '#DC2626', fillOpacity: 0.18, weight: 2 };
      case 'FIXED_FARE':
        return { color: '#2563EB', fillColor: '#2563EB', fillOpacity: 0.14, weight: 2 };
      case 'DRAFT':
        return { color: '#FFB300', fillColor: '#FFB300', fillOpacity: 0.24, weight: 2, dashArray: '6 4' };
    }
  }

  function syncLayers() {
    if (!mapInstance || !leafletRef || !markerLayer || !vectorLayer) return;
    const L = leafletRef;

    markerLayer.clearLayers();
    vectorLayer.clearLayers();

    const boundsPoints: Array<[number, number]> = [];

    for (const poly of polygons) {
      for (const ring of poly.rings) {
        const latLngs = ring.map((p) => [p.lat, p.lng] as [number, number]);
        latLngs.forEach((pt) => boundsPoints.push(pt));
        L.polygon(latLngs, zoneStyle(poly.zoneType))
          .bindPopup(`<strong>${escapeHtml(poly.name)}</strong><br/><span>${escapeHtml(poly.zoneType)}</span>`)
          .addTo(vectorLayer);
      }
    }

    if (draftPolygon.length >= 2) {
      const latLngs = draftPolygon.map((p) => [p.lat, p.lng] as [number, number]);
      if (draftPolygon.length >= 3) {
        L.polygon(latLngs, zoneStyle('DRAFT')).addTo(vectorLayer);
      } else {
        L.polyline(latLngs, { color: '#FFB300', weight: 3, dashArray: '6 4' }).addTo(vectorLayer);
      }
      for (const pt of draftPolygon) {
        L.circleMarker([pt.lat, pt.lng], {
          radius: 5,
          color: '#111827',
          fillColor: '#FFB300',
          fillOpacity: 1,
          weight: 2
        }).addTo(vectorLayer);
      }
    }

    for (const line of polylines) {
      if (line.points.length >= 2) {
        const latLngs = line.points.map((p) => [p.lat, p.lng] as [number, number]);
        latLngs.forEach((pt) => boundsPoints.push(pt));
        L.polyline(latLngs, {
          color: line.color || '#2563EB',
          weight: 4,
          opacity: 0.85
        }).addTo(vectorLayer);
      }
    }

    for (const m of markers) {
      boundsPoints.push([m.lat, m.lng]);
      const mk = L.marker([m.lat, m.lng], { icon: makeMarkerIcon(L, m) });
      const popupHtml = `<div style="min-width:140px;"><strong>${escapeHtml(m.label)}</strong>${
        m.sublabel ? `<div style="font-size:12px;color:#374151;margin-top:2px;">${escapeHtml(m.sublabel)}</div>` : ''
      }</div>`;
      mk.bindPopup(popupHtml);
      mk.addTo(markerLayer);
    }

    if (fitToData && boundsPoints.length >= 2) {
      mapInstance.fitBounds(boundsPoints, { padding: [36, 36], maxZoom: 15 });
    }
  }

  onMount(() => {
    let destroyed = false;

    (async () => {
      const L = await import('leaflet');
      if (destroyed || !containerEl) return;
      leafletRef = L;

      mapInstance = L.map(containerEl, {
        center: [center.lat, center.lng],
        zoom,
        zoomControl: true
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap',
        maxZoom: 19
      }).addTo(mapInstance);

      vectorLayer = L.layerGroup().addTo(mapInstance);
      markerLayer = L.layerGroup().addTo(mapInstance);

      mapInstance.on('click', (e: import('leaflet').LeafletMouseEvent) => {
        if (interactiveClick && onMapClick) {
          onMapClick({
            lat: Number(e.latlng.lat.toFixed(6)),
            lng: Number(e.latlng.lng.toFixed(6))
          });
        }
      });

      syncLayers();
    })();

    return () => {
      destroyed = true;
      if (mapInstance) {
        mapInstance.remove();
        mapInstance = null;
      }
    };
  });

  $effect(() => {
    if (mapInstance && center && !fitToData) {
      mapInstance.setView([center.lat, center.lng], zoom, { animate: false });
    }
  });

  $effect(() => {
    void markers;
    void polylines;
    void polygons;
    void draftPolygon;
    syncLayers();
  });
</script>

<div
  bind:this={containerEl}
  class="w-full {heightClass} rounded-lg border border-neutral-200 overflow-hidden bg-neutral-100 {interactiveClick
    ? 'cursor-crosshair'
    : ''}"
></div>
