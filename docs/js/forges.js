// GitLab, Bitbucket, Azure DevOps, Linear et Jira, à côté de GitHub (github.js) dans la page Pull requests et Tickets (suivi.js).
// Chaque service répond directement au navigateur, avec la clé de la personne. Jira ne l'accepte pas : l'application de bureau fait la lecture (bureau/machine.js).
// La clé est gardée comme celles des applications reliées (connexions.js) ; le reste (adresse, organisation, e-mail) dans S.at.forges.
import { L } from './langue.js';
import * as cx from './connexions.js';
import { PONT, pont } from './dossier.js';

/** n : nom ; prs, tickets : ce qu'il donne ; champs : ce qu'il faut en plus de la clé ; aide : où créer la clé, avec quels droits. */
export const FORGES = () => ({
  gitlab: { n: 'GitLab', prs: 1, tickets: 1, champs: [['u', L`Adresse`, 'https://gitlab.com', 'https://gitlab.com']], page: 'https://gitlab.com/-/user_settings/personal_access_tokens?name=Working+Bob&scopes=api', aide: L`Créez un jeton avec le droit « api ».` },
  bitbucket: { n: 'Bitbucket', prs: 1, champs: [['mail', L`E-mail de votre compte Atlassian`, 'vous@exemple.com', '']], page: 'https://id.atlassian.com/manage-profile/security/api-tokens', aide: L`Créez un jeton d’API avec des droits pour Bitbucket : lire le compte, les espaces, les dépôts et les pull requests, et écrire dans les pull requests pour les fusionner.` },
  azure: { n: 'Azure DevOps', prs: 1, tickets: 1, champs: [['org', L`Organisation`, 'mon-equipe', '']], page: 'https://dev.azure.com/', aide: L`Dans « User settings », « Personal access tokens », créez un jeton avec les droits « Code » (lire et écrire) et « Work Items » (lire).` },
  forgejo: { n: 'Forgejo', prs: 1, tickets: 1, bureau: 1, champs: [['u', L`Adresse`, 'https://codeberg.org', 'https://codeberg.org']], page: 'https://codeberg.org/user/settings/applications', aide: L`Marche aussi avec Gitea et votre propre serveur. Dans « Paramètres », « Applications », créez un jeton : dépôts et tickets en lecture et écriture, compte en lecture.` },
  bitbucketdc: { n: 'Bitbucket Data Center', prs: 1, bureau: 1, champs: [['u', L`Adresse`, 'https://bitbucket.mon-equipe.fr', '']], page: 'https://confluence.atlassian.com/bitbucketserver/http-access-tokens-939515499.html', aide: L`Le Bitbucket installé chez votre équipe. Dans votre compte, « HTTP access tokens », créez un jeton avec le droit d’écrire dans les dépôts.` },
  linear: { n: 'Linear', tickets: 1, champs: [], page: 'https://linear.app/settings/account/security', aide: L`Dans « Security & access », créez une clé d’API personnelle. Le droit de lire suffit.` },
  jira: { n: 'Jira', tickets: 1, bureau: 1, champs: [['u', L`Adresse de votre Jira`, 'mon-equipe.atlassian.net', ''], ['mail', L`E-mail de votre compte Atlassian`, 'vous@exemple.com', '']], page: 'https://id.atlassian.com/manage-profile/security/api-tokens', aide: L`Créez un jeton d’API, puis collez-le ici.` },
});
const ID = k => 'forge-' + k;
export const relie = k => !!cx.cleDe(ID(k));
/** Les services reliés qui donnent des pull requests ou des tickets. */
export const reliees = quoi => Object.entries(FORGES()).filter(([k, f]) => (!quoi || f[quoi]) && relie(k) && (!f.bureau || PONT)).map(([k]) => k);
export const retirer = k => cx.delier(ID(k));

const b64 = t => btoa(String.fromCharCode(...new TextEncoder().encode(t)));
const panne = s => Object.assign(new Error(s === 401 ? 'cle' : 'HTTP ' + s), { status: s });
const json = async (u, o = {}) => {
  let r; try { r = await fetch(u, { ...o, headers: { Accept: 'application/json', ...o.body ? { 'Content-Type': o.type || 'application/json' } : {}, ...o.headers }, credentials: 'omit', redirect: 'follow', signal: AbortSignal.timeout(25000) }); } catch { throw new Error('reseau'); }
  if (!r.ok) throw panne(r.status);
  if (!(r.headers.get('content-type') || '').includes('json')) throw panne(401);   // une page de connexion à la place d'une réponse
  return r.status === 204 ? null : r.json();
};
/** Une panne d'un de ces services, dite simplement. */
export const dite = (e, n) => e.message === 'cle' || e.status === 403 ? L`${n} refuse votre clé. Vérifiez ses droits, ou créez-en une autre.` : e.status === 404 ? L`${n} ne trouve pas cette adresse. Vérifiez-la.` : e.status === 429 ? L`${n} reçoit trop de demandes. Réessayez dans quelques minutes.`
  : e.status === 405 || e.status === 409 || e.status === 422 || e.status === 400 ? L`${n} refuse cette fusion : une relecture ou une vérification manque peut-être, ou cette méthode n’est pas permise dans ce projet.` : L`${n} ne répond pas. Vérifiez votre connexion et l’adresse.`;

const vide = { img: '', labels: [], mots: 0, pour: [], brouillon: false, ferme: false, fusion: false };
const parmi = async (l, n, f) => { let i = 0; const r = []; await Promise.all(Array.from({ length: Math.min(n, l.length) }, async () => { while (i < l.length) { const k = i++; r[k] = await f(l[k]); } })); return r.flat(); };
const unSeul = l => [...new Map(l.map(x => [x.url, x])).values()];

/** Chaque service : moi() ; prs(ferme) et tickets(ferme) : des lignes comme celles de tri.js, avec `ref` pour fusionner ; fusionner(ref, methode). */
const FAIRE = {
  gitlab(c, cle) {
    const base = (c.u || 'https://gitlab.com').replace(/\/+$/, '') + '/api/v4', api = (p, o = {}) => json(base + p, { ...o, headers: { 'PRIVATE-TOKEN': cle } });
    const lu = (x, pr) => ({ ...vide, n: x.iid, t: x.title, d: (x.references?.full || '').replace(/[!#]\d+$/, '') || 'GitLab', qui: x.author?.username || '', url: x.web_url, labels: x.labels || [], mots: x.user_notes_count || 0, maj: Date.parse(x.updated_at), cree: Date.parse(x.created_at), pour: (x.assignees || []).map(y => y.username), ferme: x.state === 'closed', ...pr ? { brouillon: !!x.draft, fusion: x.state === 'merged', conflit: x.has_conflicts === undefined ? undefined : !!x.has_conflicts, vers: x.target_branch, ref: { p: x.project_id, n: x.iid } } : {} });
    // Ce qui concerne la personne, où que ce soit, puis tout ce qui est ouvert dans ses vingt projets les plus actifs.
    const tout = async (quoi, etats, miens) => { const pj = await api('/projects?membership=true&archived=false&simple=true&order_by=last_activity_at&per_page=20'); return unSeul((await parmi([...miens.map(m => `/${quoi}?${m}`), ...pj.map(p => `/projects/${p.id}/${quoi}?`)].flatMap(p => etats.map(e => `${p}&state=${e}&per_page=50`)), 5, p => api(p).catch(e => { if (e.message === 'cle') throw e; return []; })))); };
    return { moi: async () => (await api('/user')).username, prs: async f => (await tout('merge_requests', f ? ['merged', 'closed'] : ['opened'], ['scope=created_by_me', 'scope=assigned_to_me'])).map(x => lu(x, 1)), tickets: async f => (await tout('issues', [f ? 'closed' : 'opened'], ['scope=created_by_me', 'scope=assigned_to_me'])).map(x => lu(x)),
      fusionner: (r, m) => api(`/projects/${r.p}/merge_requests/${r.n}/merge`, { method: 'PUT', body: JSON.stringify({ squash: m === 'squash' }) }) };
  },
  bitbucket(c, cle) {
    const base = 'https://api.bitbucket.org/2.0', api = (p, o = {}) => json(base + p, { ...o, headers: { Authorization: 'Basic ' + b64(c.mail + ':' + cle) } });
    return { moi: async () => { const u = await api('/user'); return u.nickname || u.display_name; },
      async prs(f) {
        const ws = (await api('/user/workspaces?pagelen=50')).values.map(x => x.workspace.slug), reps = await parmi(ws, 4, async w => (await api(`/repositories/${encodeURIComponent(w)}?role=member&sort=-updated_on&pagelen=25`)).values);
        return parmi(reps, 5, async r => (await api(`/repositories/${r.full_name}/pullrequests?pagelen=50&${f ? 'state=MERGED&state=DECLINED' : 'state=OPEN'}`).catch(e => { if (e.message === 'cle') throw e; return { values: [] }; })).values.map(x => ({ ...vide, n: x.id, t: x.title, d: r.full_name, qui: x.author?.nickname || x.author?.display_name || '', url: x.links.html.href, mots: x.comment_count || 0, maj: Date.parse(x.updated_on), cree: Date.parse(x.created_on), brouillon: !!x.draft, ferme: x.state !== 'OPEN', fusion: x.state === 'MERGED', vers: x.destination?.branch?.name, ref: { d: r.full_name, n: x.id } })));
      },
      fusionner: (r, m) => api(`/repositories/${r.d}/pullrequests/${r.n}/merge`, { method: 'POST', body: JSON.stringify({ type: 'pullrequest_merge_parameters', merge_strategy: { squash: 'squash', rebase: 'rebase_fast_forward' }[m] || 'merge_commit' }) }) };
  },
  azure(c, cle) {
    const org = 'https://dev.azure.com/' + encodeURIComponent(c.org), api = (p, o = {}) => json(org + p, { ...o, headers: { Authorization: 'Basic ' + b64(':' + cle) } }), e_ = encodeURIComponent;
    const projets = async () => (await api('/_apis/projects?api-version=7.1&$top=50')).value.map(p => p.name);
    return { async moi() { await projets(); const m = await api('/_apis/connectionData?api-version=7.1-preview').catch(() => null); return m?.authenticatedUser?.providerDisplayName || ''; },
      prs: async f => parmi(await projets(), 5, async p => (await api(`/${e_(p)}/_apis/git/pullrequests?searchCriteria.status=${f ? 'completed' : 'active'}&$top=50&api-version=7.1`)).value.map(x => ({ ...vide, n: x.pullRequestId, t: x.title, d: p + '/' + x.repository.name, qui: x.createdBy?.displayName || '', url: `${org}/${e_(p)}/_git/${e_(x.repository.name)}/pullrequest/${x.pullRequestId}`, labels: (x.labels || []).map(y => y.name), maj: Date.parse(x.closedDate || x.creationDate), cree: Date.parse(x.creationDate), brouillon: !!x.isDraft, fusion: x.status === 'completed', ferme: x.status !== 'active', conflit: x.mergeStatus === 'conflicts' ? true : x.mergeStatus === 'succeeded' ? false : undefined, vers: (x.targetRefName || '').replace('refs/heads/', ''), ref: { p, r: x.repository.id, n: x.pullRequestId, c: x.lastMergeSourceCommit?.commitId } }))),
      async tickets(f) {
        const ids = (await api('/_apis/wit/wiql?$top=100&api-version=7.1', { method: 'POST', body: JSON.stringify({ query: `SELECT [System.Id] FROM WorkItems WHERE [System.State] ${f ? 'IN' : 'NOT IN'} ('Closed', 'Done', 'Removed', 'Completed') ORDER BY [System.ChangedDate] DESC` }) })).workItems.map(x => x.id); if (!ids.length) return [];
        return (await api(`/_apis/wit/workitems?ids=${ids.slice(0, 100)}&fields=System.Title,System.TeamProject,System.CreatedBy,System.AssignedTo,System.Tags,System.ChangedDate,System.CreatedDate,System.CommentCount&api-version=7.1`)).value.map(({ id, fields: x }) => ({ ...vide, n: id, t: x['System.Title'], d: x['System.TeamProject'], qui: x['System.CreatedBy']?.displayName || '', url: `${org}/${e_(x['System.TeamProject'])}/_workitems/edit/${id}`, labels: (x['System.Tags'] || '').split(';').map(y => y.trim()).filter(Boolean), mots: x['System.CommentCount'] || 0, maj: Date.parse(x['System.ChangedDate']), cree: Date.parse(x['System.CreatedDate']), pour: x['System.AssignedTo'] ? [x['System.AssignedTo'].displayName] : [], ferme: !!f }));
      },
      fusionner: (r, m) => api(`/${e_(r.p)}/_apis/git/repositories/${r.r}/pullrequests/${r.n}?api-version=7.1`, { method: 'PATCH', body: JSON.stringify({ status: 'completed', lastMergeSourceCommit: { commitId: r.c }, completionOptions: { mergeStrategy: { squash: 'squash', rebase: 'rebase' }[m] || 'noFastForward' } }) }) };
  },
  forgejo(c, cle) {
    const api = async (p, corps) => { const r = await pont('forge', c.u, cle, '/api/v1' + p, corps); if (r.s >= 300) throw panne(r.s); if (r.d === null && corps === undefined) throw panne(404); return r.d; };
    const lu = (x, pr) => ({ ...vide, n: x.number, t: x.title, d: x.repository?.full_name || '', qui: x.user?.login || '', url: x.html_url, labels: (x.labels || []).map(y => y.name), mots: x.comments || 0, maj: Date.parse(x.updated_at), cree: Date.parse(x.created_at), pour: (x.assignees || []).map(y => y.login), ferme: x.state === 'closed', ...pr ? { brouillon: !!x.pull_request?.draft || /^(wip:|\[wip\]|draft:)/i.test(x.title), fusion: !!x.pull_request?.merged, ref: { d: x.repository?.full_name, n: x.number } } : {} });
    const tout = async (t, f) => unSeul((await parmi(['created=true', 'assigned=true', ...t === 'pulls' ? ['review_requested=true'] : [], 'mentioned=true'], 4, q => api(`/repos/issues/search?type=${t}&state=${f ? 'closed' : 'open'}&limit=50&${q}`))));
    return { moi: async () => (await api('/user')).login, prs: async f => (await tout('pulls', f)).map(x => lu(x, 1)), tickets: async f => (await tout('issues', f)).map(x => lu(x)),
      fusionner: (r, m) => api(`/repos/${r.d}/pulls/${r.n}/merge`, { Do: { squash: 'squash', rebase: 'rebase' }[m] || 'merge' }) };
  },
  bitbucketdc(c, cle) {
    const api = async (p, corps) => { const r = await pont('forge', c.u, cle, '/rest/api/latest' + p, corps); if (r.s >= 300) throw panne(r.s); if (r.d === null) throw panne(404); return r.d; };
    return { async moi() { const l = await api('/dashboard/pull-requests?limit=1&role=AUTHOR'); return l.values?.[0]?.author?.user?.displayName || 'Bitbucket'; },
      prs: async f => unSeul((await parmi(['AUTHOR', 'REVIEWER', 'PARTICIPANT'], 3, async q => (await Promise.all((f ? ['MERGED', 'DECLINED'] : ['OPEN']).map(e => api(`/dashboard/pull-requests?limit=100&role=${q}&state=${e}`)))).flatMap(x => x.values))).map(x => { const d = x.toRef.repository; return { ...vide, n: x.id, t: x.title, d: d.project.key + '/' + d.slug, qui: x.author?.user?.displayName || '', url: x.links?.self?.[0]?.href || '', mots: x.properties?.commentCount || 0, maj: x.updatedDate, cree: x.createdDate, brouillon: !!x.draft, ferme: x.state !== 'OPEN', fusion: x.state === 'MERGED', vers: x.toRef.displayId, conflit: x.properties?.mergeResult ? x.properties.mergeResult.outcome === 'CONFLICTED' : undefined, ref: { p: d.project.key, r: d.slug, n: x.id, v: x.version } }; })),
      fusionner: (r, m) => api(`/projects/${encodeURIComponent(r.p)}/repos/${encodeURIComponent(r.r)}/pull-requests/${r.n}/merge?version=${r.v}`, { ...m ? { strategyId: { squash: 'squash', rebase: 'rebase-ff-only' }[m] } : {} }) };
  },
  linear(c, cle) {
    const ask = async query => { const r = await json('https://api.linear.app/graphql', { method: 'POST', body: JSON.stringify({ query }), headers: { Authorization: cle } }); if (r.errors) throw panne(/auth/i.test(JSON.stringify(r.errors)) ? 401 : 500); return r.data; };
    return { moi: async () => (await ask('{viewer{displayName}}')).viewer.displayName,
      tickets: async f => (await ask(`{issues(first:100,orderBy:updatedAt,filter:{state:{type:{${f ? 'in' : 'nin'}:["completed","canceled"]}}}){nodes{number identifier title url createdAt updatedAt creator{displayName} assignee{displayName} labels{nodes{name}} team{name}}}}`)).issues.nodes.map(x => ({ ...vide, n: x.number, id: x.identifier, t: x.title, d: x.team?.name || 'Linear', qui: x.creator?.displayName || '', url: x.url, labels: x.labels.nodes.map(y => y.name), maj: Date.parse(x.updatedAt), cree: Date.parse(x.createdAt), pour: x.assignee ? [x.assignee.displayName] : [], ferme: !!f })) };
  },
  jira(c, cle) {
    const site = c.u.replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase(), lit = async (quoi, q) => { const r = await pont('jira', site, c.mail, cle, quoi, q); if (!r.d) throw panne(r.s); return r.d; };
    return { moi: async () => (await lit('moi')).displayName,
      tickets: async f => (await lit('tickets', `${f ? 'statusCategory = Done' : 'statusCategory != Done'} AND updated >= -365d ORDER BY updated DESC`)).issues.map(({ key, fields: x }) => ({ ...vide, n: +key.split('-').at(-1), id: key, t: x.summary, d: x.project?.name || key.split('-')[0], qui: x.creator?.displayName || '', url: `https://${site}/browse/${key}`, labels: x.labels || [], mots: x.comment?.total || 0, maj: Date.parse(x.updated), cree: Date.parse(x.created), pour: x.assignee ? [x.assignee.displayName] : [], ferme: !!f })) };
  },
};
/** `reglages` : S.at.forges[k]. */
export const forge = (k, reglages = {}, cle = cx.cleDe(ID(k))) => FAIRE[k](reglages, cle);
/** Vérifie la clé, puis la garde. Rend le nom du compte. */
export async function relier(k, reglages, cle) { const m = await forge(k, reglages, cle).moi(); cx.poserCle(ID(k), cle); return m; }
/** Ce qui a été écrit, remis en forme ; null si c'est impossible. */
export function propre(k, v) {
  if (['gitlab', 'forgejo', 'bitbucketdc'].includes(k)) { try { const d = v.u || { gitlab: 'gitlab.com', forgejo: 'codeberg.org' }[k] || '', u = new URL(/^https?:\/\//.test(d) ? d : 'https://' + d); return u.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(u.hostname) ? { u: u.origin + u.pathname.replace(/\/+$/, '') } : null; } catch { return null; } }
  if (k === 'azure') { const o = v.org.trim().replace(/^https?:\/\/(dev\.azure\.com\/)?/, '').replace(/(\.visualstudio\.com)?\/?$/, ''); return /^[\w.-]{1,80}$/.test(o) ? { org: o } : null; }
  const mail = (v.mail || '').trim(); if ('mail' in v && !/^\S+@\S+\.\S+$/.test(mail)) return null;
  if (k === 'jira') { const u = v.u.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase(), s = u.includes('.') ? u : u + '.atlassian.net'; return /^[a-z0-9][a-z0-9-]{0,62}\.atlassian\.net$/.test(s) ? { u: s, mail } : null; }
  return 'mail' in v ? { mail } : {};
}
