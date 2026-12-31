// Lien invité, environnements distants, et les services de code autres que GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
const boite = new Map(); globalThis.localStorage ??= { getItem: k => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, String(v)), removeItem: k => boite.delete(k) };
globalThis.window ??= globalThis; globalThis.location ??= { origin: 'http://x', pathname: '/', search: '', hash: '' }; globalThis.document ??= { documentElement: { lang: 'fr' } };
const { deplier, extrait, plier } = await import('../docs/js/partage.js');

test('lien invité : aller et retour, sans fichiers ni erreurs ; trop long, le début est laissé', async () => {
  const x = extrait({ t: 'Panier « été » 🛒', gh: { d: 'secret/projet' }, ms: [{ me: 1, t: 'Bonjour', d: 'contenu privé', f: 'a.pdf' }, { t: 'Salut\n<b>' }, { t: 'panne', e: 1 }, { me: 1, t: '' }] });
  assert.ok(!/secret|privé|pdf/.test(JSON.stringify(x))); const r = await plier(x); assert.match(r.s, /^[\w-]+$/); assert.deepEqual(await deplier(r.s), { t: x.t, m: [[1, 'Bonjour'], [0, 'Salut\n<b>']], c: 0 });
  const hasard = (n, a = 7) => { let s = ''; for (let i = 0; i < n; i++) { a = a * 48271 % 2147483647; s += String.fromCharCode(33 + a % 90); } return s; };
  const l = await plier({ v: 1, t: '', m: [[1, hasard(20000)], [0, hasard(9000, 99)], [1, 'fin']] }); assert.equal(l.coupe, 1); assert.equal((await deplier(l.s)).c, 1); assert.equal(await plier({ v: 1, t: '', m: [[1, hasard(60000)]] }), null);
  for (const s of ['', 'pas-valable', '<script>', r.s.slice(0, 20)]) assert.equal(await deplier(s), null);
});
test('environnements distants : la commande, et rien qui sorte des guillemets', async () => {
  const { commandeDistante: c } = await import('../docs/js/outils-wb.js');
  assert.equal(c({ h: 'bob@203.0.113.10', p: '2222', d: '~/site' }), "ssh -p 2222 -t bob@203.0.113.10 'cd ~/site && exec $SHELL -l'"); assert.equal(c({ h: 'mac' }, 'claude'), "ssh -t mac 'PATH=$HOME/.local/bin:$PATH claude'"); assert.equal(c({ h: 'mac' }, '3000'), 'ssh -N -L 3000:localhost:3000 mac');
  for (const x of [{ h: '-oProxyCommand=id' }, { h: 'a b' }, { h: 'a;id' }, { h: 'a', d: "x'; id" }, { h: 'a', d: '$(id)' }, { h: 'a', p: 'x' }, { h: '' }]) assert.equal(c(x), null, JSON.stringify(x));
});
test('services de code : adresses remises en forme, réponses lues, fusion avec la bonne méthode', async () => {
  const { forge, propre } = await import('../docs/js/forges.js'), vus = [], avant = globalThis.fetch;
  assert.deepEqual(propre('gitlab', { u: 'gitlab.exemple.fr/' }), { u: 'https://gitlab.exemple.fr' }); assert.equal(propre('gitlab', { u: 'http://ailleurs.fr' }), null); assert.deepEqual(propre('azure', { org: 'https://dev.azure.com/equipe/' }), { org: 'equipe' });
  assert.deepEqual(propre('jira', { u: 'equipe', mail: 'a@b.fr' }), { u: 'equipe.atlassian.net', mail: 'a@b.fr' }); assert.equal(propre('jira', { u: 'exemple.com', mail: 'a@b.fr' }), null); assert.equal(propre('bitbucket', { mail: 'non' }), null);
  const rep = [[/projects\?membership/, [{ id: 7 }]], [/projects\/7\/merge_requests\?|merge_requests\?scope=created/, [{ iid: 3, project_id: 7, title: 'Panier', state: 'opened', references: { full: 'eq/site!3' }, author: { username: 'lea' }, web_url: 'https://gitlab.com/eq/site/-/merge_requests/3', updated_at: '2026-12-01T00:00:00Z', created_at: '2026-12-01T00:00:00Z', labels: ['bug'], has_conflicts: false, target_branch: 'main' }]], [/user\/workspaces/, { values: [{ workspace: { slug: 'eq' } }] }], [/repositories\/eq\?/, { values: [{ full_name: 'eq/api' }] }], [/pullrequests\?/, { values: [{ id: 5, title: 'Prix', state: 'OPEN', author: { nickname: 'max' }, links: { html: { href: 'https://bitbucket.org/eq/api/pull-requests/5' } }, updated_on: '2026-12-01T00:00:00Z', created_on: '2026-12-01T00:00:00Z' }] }], [/graphql/, { data: { issues: { nodes: [{ number: 12, identifier: 'WEB-12', title: 'Lent', url: 'https://linear.app/x', createdAt: '2026-12-01', updatedAt: '2026-12-02', labels: { nodes: [{ name: 'perf' }] }, team: { name: 'Web' }, assignee: { displayName: 'Lea' } }] } } }]];
  globalThis.fetch = async (u, q = {}) => { vus.push([q.method || 'GET', u, q.body, q.headers]); return new Response(JSON.stringify(rep.find(([r]) => r.test(u))?.[1] ?? []), { headers: { 'content-type': 'application/json' } }); };
  try {
    const g = forge('gitlab', { u: 'https://gitlab.com' }, 'k'), l = await g.prs(false); assert.equal(l.length, 1, 'la même demande n’est comptée qu’une fois'); assert.deepEqual([l[0].d, l[0].n, l[0].qui, l[0].conflit, l[0].vers], ['eq/site', 3, 'lea', false, 'main']);
    await g.fusionner(l[0].ref, 'squash'); assert.deepEqual(vus.at(-1).slice(0, 3), ['PUT', 'https://gitlab.com/api/v4/projects/7/merge_requests/3/merge', '{"squash":true}']);
    const b = forge('bitbucket', { mail: 'a@b.fr' }, 'k'), m = await b.prs(false); assert.equal(m[0].d, 'eq/api'); assert.equal(vus.at(-1)[3].Authorization, 'Basic ' + Buffer.from('a@b.fr:k').toString('base64')); await b.fusionner(m[0].ref, 'rebase'); assert.match(vus.at(-1)[2], /rebase_fast_forward/);
    const t = await forge('linear', {}, 'k').tickets(false); assert.deepEqual([t[0].id, t[0].d, t[0].pour[0]], ['WEB-12', 'Web', 'Lea']);
    rep.push([/repos\?affiliation/, { items: [{ owner: 'eq', name: 'site', archivedAt: null }, { owner: 'eq', name: 'vieux', archivedAt: 'x' }] }], [/pulls\/\?state/, { items: [{ number: 4, title: 'Prix', state: 'open', draft: true, author: { handle: 'lea' }, targetBranch: 'main', updatedAt: '2026-12-01T00:00:00Z', createdAt: '2026-12-01T00:00:00Z', labels: [], assignees: [] }] }], [/pulls\/4\/status/, { version: 3, headOid: 'a', baseOid: 'b' }], [/pulls\/4\/merge/, { state: 'accepted' }]);
    const c = forge('gitcafe', {}, 'k'), n = await c.prs(false); assert.deepEqual([n.length, n[0].d, n[0].qui, n[0].brouillon, n[0].url], [1, 'eq/site', 'lea', true, 'https://git.cafe/eq/site/pull/4']); await c.fusionner(n[0].ref, 'squash'); const q = JSON.parse(vus.at(-1)[2]); assert.deepEqual([vus.at(-1)[1], q.expectedVersion, q.headOid, q.baseOid, q.strategy], ['https://git.cafe/api/repos/eq/site/pulls/4/merge', 3, 'a', 'b', 'squash']); assert.match(q.requestId, /^[0-9a-f-]{36}$/);
    globalThis.fetch = async () => new Response('<html>', { headers: { 'content-type': 'text/html' } }); await assert.rejects(forge('azure', { org: 'x' }, 'k').prs(false), /cle/);
  } finally { globalThis.fetch = avant; }
});
