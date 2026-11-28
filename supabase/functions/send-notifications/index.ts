// Sends queued rows from public.notifications as Expo push notifications.
// Deploy:  supabase functions deploy send-notifications
// Trigger: Database Webhook on INSERT into public.notifications (instant), and/or a
//          pg_cron job calling it every minute as a safety net.
import { createClient } from 'jsr:@supabase/supabase-js@2';

const KIND_TOGGLE: Record<string, string> = {
  hold_expiry: 'notify_hold_expiry',
  new_beds: 'notify_new_beds',
};

Deno.serve(async () => {
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  const { data: rows, error } = await sb
    .from('notifications')
    .select('id, user_id, kind, title, body')
    .is('sent_at', null)
    .order('id')
    .limit(100);
  if (error) return new Response(error.message, { status: 500 });
  if (!rows?.length) return new Response('nothing to send');

  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const { data: profiles } = await sb
    .from('profiles')
    .select('id, push_token, notify_hold_expiry, notify_new_beds')
    .in('id', userIds);
  const byId = new Map((profiles ?? []).map((p) => [p.id, p]));

  const messages = rows.flatMap((r) => {
    const p = byId.get(r.user_id);
    const toggle = KIND_TOGGLE[r.kind];
    if (!p?.push_token) return [];
    if (toggle && p[toggle as 'notify_hold_expiry'] === false) return [];
    return [{ to: p.push_token, title: r.title, body: r.body, sound: 'default' }];
  });

  if (messages.length) {
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
    if (!res.ok) return new Response(`expo push failed: ${res.status}`, { status: 502 });
  }

  // Mark everything handled (including users with no token or notifications switched off).
  await sb.from('notifications').update({ sent_at: new Date().toISOString() }).in('id', rows.map((r) => r.id));
  return new Response(`sent ${messages.length} of ${rows.length}`);
});
