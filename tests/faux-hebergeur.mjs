// Un faux Scaleway, pour les essais : les mêmes adresses et les mêmes champs que leur bibliothèque officielle (@scaleway/sdk-instance, sdk-block, sdk-iam, sdk-marketplace). Rien n'est loué.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

export const ACCES = 'SCWABCDEFGHIJKLMNOPQ', CLE = '11111111-2222-3333-4444-555555555555', PROJET = '99999999-8888-7777-6666-555555555555';
const T = (ram, heure, l, plus = {}) => ({ arch: 'x86_64', ram: ram * 2 ** 30, ncpus: ram / 2 + 1, hourly_price: heure, monthly_price: heure * 730, gpu: 0, end_of_service: false, volumes_constraint: { min_size: l ? 2e10 : 0, max_size: l }, per_volume_constraint: { l_ssd: { min_size: 1e9, max_size: l } }, ...plus });
const TYPES = { 'DEV1-S': T(2, .01, 2e10), 'DEV1-M': T(4, .02, 4e10), 'DEV1-L': T(8, .04, 8e10), 'PLAY2-MICRO': T(8, .055, 0), 'PRO2-S': T(16, .09, 0), 'VIEUX-4': T(4, .001, 4e10, { end_of_service: true }), 'ARM-4': T(4, .002, 4e10, { arch: 'arm64' }), 'PLEIN-4': T(4, .003, 4e10), 'GPU-8': T(8, .004, 8e10, { gpu: 1 }) };
const [LOCAL, BLOC] = [randomUUID(), randomUUID()];

/** `ip` : l'adresse que donne le serveur allumé. `casse` : { [« MÉTHODE motif »]: [code, corps] }, pour faire échouer une demande. */
export async function faux({ ip = '203.0.113.7' } = {}) {
  const m = { serveurs: new Map(), volumes: new Map(), appels: [], prepares: [], casse: {}, lent: 0, ip };
  const s = createServer(async (q, r) => {
    let corps = ''; for await (const d of q) corps += d;
    const dit = (c, d) => { r.writeHead(c, { 'Content-Type': 'application/json' }); r.end(d === undefined ? '' : JSON.stringify(d)); }, absent = () => dit(404, { type: 'not_found', message: 'resource is not found' });
    const u = new URL(q.url, 'http://x'), p = u.pathname, j = /json/.test(q.headers['content-type'] || '') && corps ? JSON.parse(corps) : null, quoi = q.method + ' ' + p; m.appels.push(quoi);
    if (q.headers['x-auth-token'] !== CLE) return dit(401, { type: 'denied_authentication', message: 'authentication is denied' });
    for (const [k, v] of Object.entries(m.casse)) if (new RegExp(k).test(quoi)) return dit(...v);
    if (p === '/iam/v1alpha1/api-keys/' + ACCES) return dit(200, { access_key: ACCES, default_project_id: PROJET });
    if (p === '/marketplace/v2/local-images') { const l = u.searchParams.get('type') === 'instance_local'; return dit(200, { local_images: u.searchParams.get('image_label') === 'ubuntu_noble' ? [{ id: l ? LOCAL : BLOC, arch: 'x86_64', zone: u.searchParams.get('zone'), type: u.searchParams.get('type'), label: 'ubuntu_noble', compatible_commercial_types: Object.keys(TYPES).filter(k => l === !!TYPES[k].volumes_constraint.max_size) }] : [], total_count: 1 }); }
    let x = /^\/block\/v1\/zones\/[^/]+\/volumes\/([^/]+)$/.exec(p) || /^\/instance\/v1\/zones\/[^/]+\/volumes\/([^/]+)$/.exec(p);
    if (x) { const v = m.volumes.get(x[1]); if (!v || p.startsWith('/block') !== (v.genre === 'sbs_volume')) return absent(); if (q.method === 'GET') return dit(200, { id: x[1], status: v.pris ? 'in_use' : 'available' }); if (v.pris) return dit(412, { type: 'precondition_failed', message: 'in use' }); m.volumes.delete(x[1]); return dit(204); }
    const [, zone, reste] = /^\/instance\/v1\/zones\/([^/]+)\/(.*)$/.exec(p) || []; if (!zone) return absent();
    if (reste === 'products/servers') { const n = +u.searchParams.get('page'), l = Object.entries(TYPES).slice((n - 1) * 5, n * 5); return dit(200, { servers: Object.fromEntries(l) }); }
    if (reste === 'products/servers/availability') return dit(200, { servers: +u.searchParams.get('page') === 1 ? Object.fromEntries(Object.keys(TYPES).map(k => [k, { availability: k === 'PLEIN-4' ? 'shortage' : 'available' }])) : {} });
    if (reste === 'servers' && q.method === 'GET') return dit(200, { servers: [...m.serveurs.values()].filter(s => s.zone === zone && (!u.searchParams.get('tags') || s.tags.includes(u.searchParams.get('tags')))) });
    if (reste === 'servers' && q.method === 'POST') {
      const t = TYPES[j.commercial_type], v = j.volumes?.[0]; if (!t || j.project !== PROJET || ![LOCAL, BLOC].includes(j.image) || v.volume_type !== (j.image === LOCAL ? 'l_ssd' : 'sbs_volume') || v.size % 512 || t.volumes_constraint.max_size && v.size > t.volumes_constraint.max_size) return dit(400, { type: 'invalid_arguments', message: 'invalid argument(s)' });
      const id = randomUUID(), vid = randomUUID(); m.volumes.set(vid, { genre: v.volume_type, pris: true });
      m.serveurs.set(id, { id, zone, name: j.name, tags: j.tags, commercial_type: j.commercial_type, state: 'stopped', creation_date: new Date().toISOString(), public_ips: [], public_ip: null, volumes: { 0: { id: vid, volume_type: v.volume_type } }, ram: t.ram }); return dit(201, { server: m.serveurs.get(id) });
    }
    x = /^servers\/([^/]+)(\/action|\/user_data\/cloud-init)?$/.exec(reste); const e = x && m.serveurs.get(x[1]); if (!e) return absent();
    const oter = tout => { m.serveurs.delete(e.id); for (const v of Object.values(e.volumes)) if (tout && v.volume_type === 'l_ssd') m.volumes.delete(v.id); else m.volumes.get(v.id).pris = false; };
    if (x[2]?.startsWith('/user')) { m.prepares.push(corps); return dit(204); }
    if (x[2]) {
      const vers = (a, b, f) => { e.state = a; setTimeout(() => { e.state = b; f?.(); }, 150); };
      if (j.action === 'poweron' && e.state === 'stopped') vers('starting', 'running', () => { e.public_ip = { id: randomUUID(), address: m.ip, dynamic: true }; e.public_ips = [e.public_ip]; });
      else if (j.action === 'poweroff' && e.state === 'running') vers('stopping', 'stopped', () => { e.public_ip = null; e.public_ips = []; });
      else if (j.action === 'terminate' && e.state === 'running') vers('stopping', 'stopping', () => oter(true));
      else return dit(400, { type: 'invalid_request_error', message: 'action not allowed' });
      return dit(202, { task: { id: randomUUID() } });
    }
    if (q.method === 'DELETE') { if (e.state !== 'stopped') return dit(400, { message: 'instance should be powered off' }); oter(false); return dit(204); }
    return dit(200, { server: e });
  });
  await new Promise(ok => s.listen(0, '127.0.0.1', ok));
  return Object.assign(m, { base: 'http://127.0.0.1:' + s.address().port, fermer: () => { s.closeAllConnections(); s.close(); } });
}
