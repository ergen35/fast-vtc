import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { logAdminAudit } from '$lib/server/supabase';
import { canAccessModule } from '$lib/types';

export const load: PageServerLoad = async ({ locals, url }) => {
  const admin = locals.adminProfile;
  if (!admin || !canAccessModule(admin.role, 'support')) {
    throw error(403, 'Accès refusé.');
  }

  const ticketStatus = url.searchParams.get('status') || '';

  let ticketQuery = locals.supabase
    .from('support_tickets')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(100);

  if (ticketStatus) {
    ticketQuery = ticketQuery.eq('status', ticketStatus);
  }

  const [ticketsRes, lowRatingsRes, watchlistRes] = await Promise.all([
    ticketQuery,
    locals.supabase
      .from('ratings')
      .select('*')
      .lt('score', 3)
      .order('created_at', { ascending: false })
      .limit(50),
    locals.supabase
      .from('profiles')
      .select('id, full_name, phone, role, rating_avg, rating_count, is_active')
      .in('role', ['DRIVER', 'CLIENT'])
      .lt('rating_avg', 3.8)
      .gt('rating_count', 0)
      .order('rating_avg', { ascending: true })
      .limit(50)
  ]);

  const userIds = Array.from(
    new Set([
      ...(ticketsRes.data ?? []).map((t) => t.user_id),
      ...(lowRatingsRes.data ?? []).flatMap((r) => [r.rater_id, r.rated_id])
    ])
  );

  const profileMap = new Map<string, { full_name: string | null; phone: string; role: string }>();
  if (userIds.length > 0) {
    const { data: profiles } = await locals.supabase
      .from('profiles')
      .select('id, full_name, phone, role')
      .in('id', userIds);
    for (const p of profiles ?? []) {
      profileMap.set(p.id, p);
    }
  }

  const tickets = (ticketsRes.data ?? []).map((t) => {
    const u = profileMap.get(t.user_id);
    return {
      ...t,
      user_name: u?.full_name || u?.phone || t.user_id.slice(0, 8),
      user_phone: u?.phone || '',
      user_role: u?.role || 'CLIENT'
    };
  });

  const lowRatings = (lowRatingsRes.data ?? []).map((r) => {
    const rater = profileMap.get(r.rater_id);
    const rated = profileMap.get(r.rated_id);
    return {
      ...r,
      rater_name: rater?.full_name || rater?.phone || 'Utilisateur',
      rated_name: rated?.full_name || rated?.phone || 'Utilisateur',
      rated_role: rated?.role || 'DRIVER'
    };
  });

  return {
    tickets,
    lowRatings,
    watchlist: watchlistRes.data ?? [],
    ticketStatus
  };
};

export const actions: Actions = {
  updateTicket: async ({ locals, request, getClientAddress }) => {
    const admin = locals.adminProfile;
    if (!admin || !canAccessModule(admin.role, 'support')) {
      return fail(403, { error: 'Action non autorisée.' });
    }

    const formData = await request.formData();
    const ticketId = String(formData.get('ticket_id') ?? '');
    const status = String(formData.get('status') ?? '');

    if (!ticketId || !['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
      return fail(400, { error: 'Statut de ticket invalide.' });
    }

    const { error: updErr } = await locals.supabase
      .from('support_tickets')
      .update({
        status,
        assigned_to: admin.id
      })
      .eq('id', ticketId);

    if (updErr) {
      return fail(400, { error: updErr.message });
    }

    await logAdminAudit({
      actorId: admin.id,
      action: `TICKET_${status}`,
      targetTable: 'support_tickets',
      targetId: ticketId,
      newData: { status, assigned_to: admin.id },
      ipAddress: getClientAddress()
    });

    return { success: true, message: 'Ticket support mis à jour.' };
  }
};
