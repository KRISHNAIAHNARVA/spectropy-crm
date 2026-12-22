import { emailValue } from '../_auth.js';
import { hashPassword, passwordIterations } from '../_password.js';
import { makeUserToken } from '../_middleware.js';
export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null), email = emailValue(body?.email);
  const name = typeof body?.name === 'string' ? body.name.trim() : '', password = typeof body?.password === 'string' ? body.password : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return Response.json({ error:'Enter a valid email address.' }, { status:400 });
  if (!name || name.length > 100) return Response.json({ error:'Enter your name.' }, { status:400 });
  if (password.length < 12 || password.length > 128) return Response.json({ error:'Password must be at least 12 characters.' }, { status:400 });
  if (await env.DB.prepare('SELECT user_id FROM user_accounts WHERE email = ?').bind(email).first()) return Response.json({ error:'An account with this email already exists.' }, { status:409 });
  const row = await env.DB.prepare('SELECT data FROM crm_state WHERE id = 1').first(); if (!row) return Response.json({ error:'CRM is not initialized yet.' }, { status:409 });
  const id = `u_${crypto.randomUUID().replaceAll('-','')}`, c = await hashPassword(password), now = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO user_accounts (user_id,email,display_name,phone,avatar_data_url,password_salt,password_hash,password_iterations,must_change_password,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,0,?,?)`).bind(id,email,name,'','',c.salt,c.hash,passwordIterations,now,now).run();
  const state = JSON.parse(row.data); state.users.push({id,name,role:'Sales',phone:'',rate:0,active:true,perms:{addLeads:true,allLeads:false,assign:false,quotes:true,approve:false,invoices:true,reports:false,catalog:false,team:false}});
  await env.DB.prepare('UPDATE crm_state SET data = ?, rev = rev + 1 WHERE id = 1').bind(JSON.stringify(state)).run();
  const token = await makeUserToken(env,id); return Response.json({ok:true},{headers:{'Set-Cookie':`sp_session=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=1209600`}});
}
