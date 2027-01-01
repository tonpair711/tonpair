/**
 * /api/skills：技能庫上鎖內容，前三篇以外整篇都在這裡（Cloudflare Pages Function，2027-01-01）
 *
 *   POST {password}   密碼對就發登入 cookie
 *   GET  ?id=代號      有有效 cookie 才回完整內容（HTML 片段）
 *
 * 加密變數（_build/skills_password.py 會設）：
 *   SKILLS_PASSWORD   本月密碼。換了之後，舊 cookie 立刻失效（簽章把密碼算進去）
 *   SKILLS_KEY        解開 functions/_skills_locked.js 的鑰匙。repo 是公開的，只放密文
 */
import LOCKED from '../_skills_locked.js';

const DAYS = 35;
const COOKIE = 'tp_skills';
// 同一個 IP 十五分鐘內錯 30 次就先擋。教室或公司會共用 IP，所以門檻放寬。
// 用邊緣快取計數，各機房各算各的，擋一般的猜測程式夠用。
const MAX_FAIL = 30;
const WINDOW_SEC = 900;
const enc = new TextEncoder();

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...headers }
});
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hmac(env, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode('cookie:' + env.SKILLS_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}

// 兩邊先各自簽過再比，長度固定，不會從回應時間猜出密碼
function same(a, b) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function failures(request, add) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || typeof caches === 'undefined') return 0;
  try {
    const key = new Request(new URL('/api/skills-limit/' + encodeURIComponent(ip), request.url).toString());
    const hit = await caches.default.match(key);
    let rec = hit ? await hit.json() : null;
    if (!rec || Date.now() - rec.start > WINDOW_SEC * 1000) rec = { start: Date.now(), n: 0 };
    if (add) {
      rec.n += 1;
      await caches.default.put(key, new Response(JSON.stringify(rec), { headers: { 'Cache-Control': 'max-age=' + WINDOW_SEC } }));
    }
    return rec.n;
  } catch (err) {
    console.error('skills_limit: ' + err);
    return 0;
  }
}

async function login(request, env) {
  if (await failures(request, false) >= MAX_FAIL) return json({ ok: false, error: 'too_many' }, 429);
  const raw = await request.text();
  let body = null;
  try { body = raw.length < 1000 ? JSON.parse(raw) : null; } catch { /* 下面一起擋 */ }
  if (!body || typeof body.password !== 'string') return json({ ok: false, error: 'bad_request' }, 400);
  const [a, b] = await Promise.all([hmac(env, 'pw:' + body.password.trim()), hmac(env, 'pw:' + env.SKILLS_PASSWORD)]);
  if (!same(a, b)) {
    await failures(request, true);
    return json({ ok: false, error: 'wrong' }, 401);
  }
  const exp = Date.now() + DAYS * 864e5;
  const sig = await hmac(env, `${exp}|${env.SKILLS_PASSWORD}`);
  return json({ ok: true }, 200, {
    'Set-Cookie': `${COOKIE}=${exp}.${sig}; Path=/api/skills; Max-Age=${DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`
  });
}

async function read(request, env) {
  const m = (request.headers.get('Cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=(\\d+)\\.([0-9a-f]{64})(?:;|$)`));
  if (!m || Number(m[1]) < Date.now() || !same(m[2], await hmac(env, `${m[1]}|${env.SKILLS_PASSWORD}`))) {
    return json({ ok: false, error: 'locked' }, 401);
  }
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!id) return json({ ok: true });   // 首頁只問「有沒有登入」
  if (!Object.hasOwn(LOCKED, id)) return json({ ok: false, error: 'not_found' }, 404);
  const buf = unb64(LOCKED[id]);
  const key = await crypto.subtle.importKey('raw', unb64(env.SKILLS_KEY), 'AES-GCM', false, ['decrypt']);
  const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: buf.slice(0, 12), additionalData: enc.encode(id) }, key, buf.slice(12));
  return json({ ok: true, html: new TextDecoder().decode(plain) });
}

export async function onRequest({ request, env }) {
  if (!env.SKILLS_PASSWORD || !env.SKILLS_KEY) {
    console.error('缺少加密變數 SKILLS_PASSWORD 或 SKILLS_KEY');
    return json({ ok: false, error: 'not_configured' }, 503);
  }
  if (request.method === 'POST') return login(request, env);
  if (request.method === 'GET') return read(request, env);
  return json({ ok: false, error: 'method_not_allowed' }, 405);
}
