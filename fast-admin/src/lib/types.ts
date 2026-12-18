export type AdminRole =
  | 'ADMIN_SUPER'
  | 'ADMIN_KYC'
  | 'ADMIN_OPS'
  | 'ADMIN_FINANCE'
  | 'ADMIN_SUPPORT';

export type UserRole = 'CLIENT' | 'DRIVER' | AdminRole;

export type VehicleType = 'ZEM' | 'TAXI_STANDARD' | 'TAXI_COMFORT';

export type KycStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED_PARTIAL' | 'SUSPENDED';

export type DocStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export type RideStatus =
  | 'SEARCHING'
  | 'ACCEPTED'
  | 'ARRIVING'
  | 'DRIVER_ARRIVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED_BY_CLIENT'
  | 'CANCELLED_BY_DRIVER'
  | 'CANCELLED_BY_ADMIN'
  | 'NO_DRIVER_FOUND';

export type AdminModule =
  | 'live-ops'
  | 'kyc'
  | 'drivers'
  | 'clients'
  | 'rides'
  | 'finance'
  | 'support'
  | 'geo-marketing'
  | 'system';

export interface AdminProfile {
  id: string;
  phone: string;
  full_name: string | null;
  role: AdminRole;
  city_id: string | null;
  is_active: boolean;
}

export interface CityRow {
  id: string;
  slug: string;
  name: string;
  country_code: string;
  country_name: string;
  dial_code: string;
  currency: string;
  office_address: string | null;
  support_phone: string | null;
  is_active: boolean;
  center_lat?: number;
  center_lng?: number;
}

export const ADMIN_ROLES: AdminRole[] = [
  'ADMIN_SUPER',
  'ADMIN_KYC',
  'ADMIN_OPS',
  'ADMIN_FINANCE',
  'ADMIN_SUPPORT'
];

export const ROLE_LABELS: Record<AdminRole, string> = {
  ADMIN_SUPER: 'Super Admin',
  ADMIN_KYC: 'Agent KYC',
  ADMIN_OPS: 'Opérateur Live Ops',
  ADMIN_FINANCE: 'Comptable / Finance',
  ADMIN_SUPPORT: 'Support & Qualité'
};

export const MODULE_PERMISSIONS: Record<AdminModule, AdminRole[]> = {
  'live-ops': ['ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT', 'ADMIN_KYC', 'ADMIN_FINANCE'],
  kyc: ['ADMIN_SUPER', 'ADMIN_KYC'],
  drivers: ['ADMIN_SUPER', 'ADMIN_KYC', 'ADMIN_OPS', 'ADMIN_SUPPORT'],
  clients: ['ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT', 'ADMIN_FINANCE'],
  rides: ['ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT', 'ADMIN_FINANCE'],
  finance: ['ADMIN_SUPER', 'ADMIN_FINANCE'],
  support: ['ADMIN_SUPER', 'ADMIN_OPS', 'ADMIN_SUPPORT'],
  'geo-marketing': ['ADMIN_SUPER', 'ADMIN_OPS'],
  system: ['ADMIN_SUPER']
};

export function isAdminRole(role: string | null | undefined): role is AdminRole {
  return Boolean(role && ADMIN_ROLES.includes(role as AdminRole));
}

export function canAccessModule(role: AdminRole | null | undefined, mod: AdminModule): boolean {
  if (!role) return false;
  return MODULE_PERMISSIONS[mod].includes(role);
}

export function formatFcfa(amount: number | bigint | null | undefined): string {
  const num = Number(amount ?? 0);
  return `${Math.round(num).toLocaleString('fr-FR')} FCFA`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function vehicleLabel(v: string | null | undefined): string {
  switch (v) {
    case 'ZEM':
      return 'Fast Zem';
    case 'TAXI_STANDARD':
      return 'Fast Taxi';
    case 'TAXI_COMFORT':
      return 'Fast Confort';
    default:
      return v ?? '—';
  }
}

export function parseGeoJsonPoint(val: unknown): { lat: number; lng: number } | null {
  if (!val) return null;
  if (typeof val === 'object' && val !== null && 'coordinates' in val) {
    const coords = (val as { coordinates: unknown }).coordinates;
    if (Array.isArray(coords) && coords.length >= 2) {
      return { lng: Number(coords[0]), lat: Number(coords[1]) };
    }
  }
  if (typeof val === 'string') {
    // Format WKT POINT(lng lat) ou EWKB hex non décodé
    const m = val.match(/POINT\s*\(\s*([-0-9.]+)\s+([-0-9.]+)\s*\)/i);
    if (m) {
      return { lng: Number(m[1]), lat: Number(m[2]) };
    }
  }
  return null;
}
