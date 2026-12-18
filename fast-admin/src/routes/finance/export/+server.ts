import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { canAccessModule } from '$lib/types';

function csvCell(val: unknown): string {
  const s = String(val ?? '');
  return `"${s.replaceAll('"', '""')}"`;
}

export const GET: RequestHandler = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'finance')) {
    throw error(403, 'Accès refusé.');
  }

  const kind = url.searchParams.get('kind') || 'rides';

  if (kind === 'withdrawals') {
    const { data: rows } = await locals.supabase
      .from('withdrawal_requests')
      .select('id, driver_id, amount_xof, fee_xof, net_amount_xof, provider, destination_phone, status, external_ref, created_at, processed_at')
      .order('created_at', { ascending: false })
      .limit(1000);

    const header = [
      'id',
      'driver_id',
      'amount_xof',
      'fee_xof',
      'net_amount_xof',
      'provider',
      'destination_phone',
      'status',
      'external_ref',
      'created_at',
      'processed_at'
    ].join(',');
    const lines = (rows ?? []).map((r) =>
      [
        r.id,
        r.driver_id,
        r.amount_xof,
        r.fee_xof,
        r.net_amount_xof,
        r.provider,
        r.destination_phone,
        r.status,
        r.external_ref,
        r.created_at,
        r.processed_at
      ]
        .map(csvCell)
        .join(',')
    );

    return new Response(`\uFEFF${[header, ...lines].join('\n')}`, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="fast-retraits-uemoa.csv"'
      }
    });
  }

  const { data: rides } = await locals.supabase
    .from('rides')
    .select(
      'id, city_id, vehicle_type, status, payment_method, payment_status, estimated_fare_xof, waiting_fee_xof, discount_xof, final_fare_xof, commission_xof, driver_net_xof, tip_xof, requested_at, completed_at'
    )
    .order('requested_at', { ascending: false })
    .limit(1500);

  const header = [
    'id',
    'city_id',
    'vehicle_type',
    'status',
    'payment_method',
    'payment_status',
    'estimated_fare_xof',
    'waiting_fee_xof',
    'discount_xof',
    'final_fare_xof',
    'commission_xof',
    'driver_net_xof',
    'tip_xof',
    'requested_at',
    'completed_at'
  ].join(',');

  const lines = (rides ?? []).map((r) =>
    [
      r.id,
      r.city_id,
      r.vehicle_type,
      r.status,
      r.payment_method,
      r.payment_status,
      r.estimated_fare_xof,
      r.waiting_fee_xof,
      r.discount_xof,
      r.final_fare_xof,
      r.commission_xof,
      r.driver_net_xof,
      r.tip_xof,
      r.requested_at,
      r.completed_at
    ]
      .map(csvCell)
      .join(',')
  );

  return new Response(`\uFEFF${[header, ...lines].join('\n')}`, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="fast-courses-comptabilite.csv"'
    }
  });
};
