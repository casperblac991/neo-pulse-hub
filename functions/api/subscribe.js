// NEO newsletter capture -> shared Supabase newsletter_subscribers via RPC.
// Anon key is the public browser key (RLS/RPC consent enforced server-side).
const SUPABASE_URL = 'https://mtirzcuntupkuavmjtcv.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im10aXJ6Y3VudHVwa3Vhdm1qdGN2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzcyMDEwNjEsImV4cCI6MjA5Mjc3NzA2MX0.npI70eZJU5PB-Si0cST_iYJnRFzomn8tBx1IeVU7wHU';
export async function onRequestPost({ request }) {
  let body; try { body = await request.json(); } catch { return Response.json({ok:false,error:'invalid_json'},{status:400}); }
  const email = String(body.email||'').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return Response.json({ok:false,error:'invalid_email'},{status:400});
  if (body.marketingConsent !== true && body.consent !== true) return Response.json({ok:false,error:'consent_required'},{status:400});
  const r = await fetch(SUPABASE_URL + '/rest/v1/rpc/subscribe_to_newsletter', { method:'POST', headers:{apikey:SUPABASE_ANON_KEY, Authorization:'Bearer '+SUPABASE_ANON_KEY, 'Content-Type':'application/json'}, body: JSON.stringify({p_email:email, p_source:'neo-'+String(body.source||'website').replace(/[^a-z0-9_-]/gi,'_').slice(0,60), p_consent:true}) });
  if (!r.ok) return Response.json({ok:false,error:'storage_failed'},{status:502});
  let confirmationSent = false;
  try {
    const cr = await fetch(SUPABASE_URL + '/functions/v1/request-confirmation', { method:'POST', headers:{apikey:SUPABASE_ANON_KEY, Authorization:'Bearer '+SUPABASE_ANON_KEY, 'Content-Type':'application/json'}, body: JSON.stringify({email, lang: body.lang === 'en' ? 'en' : 'ar'}) });
    const cj = await cr.json().catch(() => ({}));
    confirmationSent = cj.sent === true;
  } catch (_) { confirmationSent = false; }
  return Response.json({ok:true, confirmationSent});
}
