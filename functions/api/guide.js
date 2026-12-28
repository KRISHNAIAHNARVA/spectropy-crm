import { guideFile, guideLink } from '../_guides.js';

export async function onRequestGet({ request, env, data }) {
  const file = guideFile(data.actor, new URL(request.url).searchParams.get('format'));
  if (!file) return Response.json({ error: 'No user guide is available for this login' }, { status: 404 });
  return Response.json({ url: await guideLink(env, file) }, { headers: { 'Cache-Control': 'no-store' } });
}
