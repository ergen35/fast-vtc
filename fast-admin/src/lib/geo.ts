export interface LatLng {
  lat: number;
  lng: number;
}

function hexToBytes(hex: string): Uint8Array | null {
  if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 2 !== 0) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function decodeEwkbPoint(hex: string): LatLng | null {
  const bytes = hexToBytes(hex);
  if (!bytes || bytes.length < 21) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const littleEndian = bytes[0] === 1;
  const rawType = view.getUint32(1, littleEndian);
  const hasSrid = (rawType & 0x20000000) !== 0;
  const geomType = rawType & 0xff;
  if (geomType !== 1) return null;
  const offset = hasSrid ? 9 : 5;
  if (bytes.length < offset + 16) return null;
  const lng = view.getFloat64(offset, littleEndian);
  const lat = view.getFloat64(offset + 8, littleEndian);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return { lat, lng };
}

function decodeEwkbPolygon(hex: string): LatLng[][] | null {
  const bytes = hexToBytes(hex);
  if (!bytes || bytes.length < 25) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const littleEndian = bytes[0] === 1;
  const rawType = view.getUint32(1, littleEndian);
  const hasSrid = (rawType & 0x20000000) !== 0;
  const geomType = rawType & 0xff;
  if (geomType !== 3) return null;
  let offset = hasSrid ? 9 : 5;
  if (bytes.length < offset + 4) return null;
  const numRings = view.getUint32(offset, littleEndian);
  offset += 4;
  const rings: LatLng[][] = [];
  for (let r = 0; r < numRings; r++) {
    if (bytes.length < offset + 4) return null;
    const numPoints = view.getUint32(offset, littleEndian);
    offset += 4;
    const ring: LatLng[] = [];
    for (let p = 0; p < numPoints; p++) {
      if (bytes.length < offset + 16) return null;
      const lng = view.getFloat64(offset, littleEndian);
      const lat = view.getFloat64(offset + 8, littleEndian);
      offset += 16;
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        ring.push({ lat, lng });
      }
    }
    if (ring.length > 0) rings.push(ring);
  }
  return rings.length > 0 ? rings : null;
}

export function parsePostgisPoint(val: unknown): LatLng | null {
  if (!val) return null;
  if (typeof val === 'object' && val !== null) {
    if ('lat' in val && 'lng' in val) {
      const lat = Number((val as { lat: unknown }).lat);
      const lng = Number((val as { lng: unknown }).lng);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
    if ('coordinates' in val) {
      const coords = (val as { coordinates: unknown }).coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const lng = Number(coords[0]);
        const lat = Number(coords[1]);
        if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
      }
    }
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const wkt = trimmed.match(/POINT\s*\(\s*([-0-9.]+)\s+([-0-9.]+)\s*\)/i);
    if (wkt) {
      const lng = Number(wkt[1]);
      const lat = Number(wkt[2]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
    }
    if (/^[0-9a-fA-F]+$/.test(trimmed)) {
      return decodeEwkbPoint(trimmed);
    }
  }
  return null;
}

export function parsePostgisPolygon(val: unknown): LatLng[][] | null {
  if (!val) return null;
  if (typeof val === 'object' && val !== null && 'coordinates' in val) {
    const coords = (val as { coordinates: unknown }).coordinates;
    if (Array.isArray(coords)) {
      const rings: LatLng[][] = [];
      for (const ring of coords) {
        if (Array.isArray(ring)) {
          const pts: LatLng[] = [];
          for (const pair of ring) {
            if (Array.isArray(pair) && pair.length >= 2) {
              const lng = Number(pair[0]);
              const lat = Number(pair[1]);
              if (Number.isFinite(lat) && Number.isFinite(lng)) {
                pts.push({ lat, lng });
              }
            }
          }
          if (pts.length > 0) rings.push(pts);
        }
      }
      return rings.length > 0 ? rings : null;
    }
  }
  if (typeof val === 'string') {
    const trimmed = val.trim();
    const wkt = trimmed.match(/POLYGON\s*\(\((.+)\)\)/i);
    if (wkt) {
      const pts = wkt[1]
        .split(',')
        .map((pair) => pair.trim().split(/\s+/))
        .filter((parts) => parts.length >= 2)
        .map((parts) => ({ lng: Number(parts[0]), lat: Number(parts[1]) }))
        .filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng));
      return pts.length > 0 ? [pts] : null;
    }
    if (/^[0-9a-fA-F]+$/.test(trimmed)) {
      return decodeEwkbPolygon(trimmed);
    }
  }
  return null;
}

export function toWktPoint(lat: number, lng: number): string {
  return `SRID=4326;POINT(${lng} ${lat})`;
}

export function toWktPolygon(points: LatLng[]): string {
  if (points.length < 3) {
    throw new Error('Un polygone nécessite au moins 3 sommets.');
  }
  const first = points[0];
  const last = points[points.length - 1];
  const closed =
    first.lat === last.lat && first.lng === last.lng ? points : [...points, first];
  const coordStr = closed.map((p) => `${p.lng} ${p.lat}`).join(', ');
  return `SRID=4326;POLYGON((${coordStr}))`;
}
