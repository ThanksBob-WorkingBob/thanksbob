// Louer un serveur chez Scaleway (Paris) depuis Working Bob, sur le compte de la personne : c'est elle que Scaleway facture, Working Bob n'avance et ne reçoit rien.
// La clé d'API reste sur cet ordinateur, chiffrée par lui ; la page de l'application ne peut pas la relire. Rien n'est loué ni supprimé sans un oui dans une fenêtre de l'ordinateur.
// Un seul serveur à la fois par ordinateur, avec sa propre clé SSH. L'étiquette « working-bob » le retrouve chez Scaleway, même si tout est perdu ici.
import { execFile } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ZONES = ['fr-par-1', 'fr-par-2'], TAG = 'working-bob', UUID = /^[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}$/i, ACCES = /^SCW[A-Z\d]{10,30}$/, IP = /^[\d.]{7,15}$/;
const refus = (m, dit) => { throw Object.assign(new Error(m), { dit }); }, attends = ms => new Promise(r => setTimeout(r, ms));

/** Ce que le serveur prépare seul à son premier démarrage : un utilisateur sans droit d'administrateur, ouvert par notre clé seulement, et les outils courants. */
export const preparation = cle => `#cloud-config
users:
  - name: bob
    shell: /bin/bash
    lock_passwd: true
    ssh_authorized_keys:
      - ${cle.trim()}
ssh_pwauth: false
package_update: true
packages: [git, curl, ca-certificates, build-essential, python3, python3-venv, nodejs, npm, unattended-upgrades]
`;
/** Les réglages SSH de ce serveur, à part de ceux de la personne : sa clé, et l'empreinte vue à la première connexion. Un nom de dossier peut contenir une espace. */
export const reglages = dossier => {
  const q = n => '"' + join(dossier, n).replace(/\\/g, '/').replace(/%/g, '%%') + '"';
  return `Host *\n  IdentityFile ${q('cle')}\n  IdentitiesOnly yes\n  UserKnownHostsFile ${q('connus')}\n  StrictHostKeyChecking accept-new\n`;
};
/** Trois tailles au plus : la moins chère d'au moins 4, 8 et 16 Go. */
export function trois(l) {
  const r = []; for (const go of [4, 8, 16]) { const x = l.filter(x => x.ram >= go * .92e9 && x.ram < go * 4e9).sort((a, b) => a.heure - b.heure)[0]; if (x && !r.includes(x)) r.push(x); }
  return r;
}

/** `ou()` : dossier de l'application. `coffre` : { sur(), chiffrer(texte), lire(texte) }. `demander(message, détail, oui)` : vrai si la personne accepte. */
export function hebergeur({ ou, coffre, demander, L, base = 'https://api.scaleway.com', pas = 5000 }) {
  const dossier = () => join(ou(), 'serveur-loue'), F = n => join(dossier(), n), fichier = () => F('compte.json');
  let memoire = null, occupe = false;
  const lire = () => { if (!memoire) try { memoire = JSON.parse(readFileSync(fichier(), 'utf8')) || {}; } catch { memoire = {}; } return memoire; };
  const garder = x => {
    memoire = { ...lire(), ...x }; const { clair, ...d } = memoire;   // sans coffre sûr, la clé ne vit que le temps de l'application
    mkdirSync(dossier(), { recursive: true, mode: 0o700 }); writeFileSync(fichier() + '.neuf', JSON.stringify(d), { mode: 0o600 }); renameSync(fichier() + '.neuf', fichier());
  };
  const secret = () => { const d = lire(); if (d.clair) return d.clair; if (d.cle && coffre.sur()) try { return coffre.lire(d.cle); } catch {} return ''; };

  async function api(chemin, { m = 'GET', corps, texte, cle = secret() } = {}) {
    if (!cle) refus('hebcle');
    let r; try { r = await fetch(base + chemin, { method: m, redirect: 'error', signal: AbortSignal.timeout(30000), headers: { 'X-Auth-Token': cle, ...corps ? { 'Content-Type': 'application/json' } : texte ? { 'Content-Type': 'text/plain' } : {} }, body: corps ? JSON.stringify(corps) : texte }); } catch { refus('hebreseau'); }
    const t = await r.text(); let d = {}; try { d = t ? JSON.parse(t) : {}; } catch {}
    if (r.ok) return d;
    const type = d.type || '', e = r.status === 401 || type === 'denied_authentication' ? 'hebcle' : r.status === 404 ? 'hebabsent' : /quota/.test(type) ? 'hebquota' : /stock/.test(type) ? 'hebstock' : r.status === 403 ? 'hebdroit' : 'heberreur';
    refus(e, e === 'hebabsent' || e === 'hebcle' ? undefined : String(d.message || r.status).slice(0, 300));
  }
  const absent = e => { if (e.message !== 'hebabsent') throw e; };
  const I = z => `/instance/v1/zones/${z}`;
  const resume = (s, z) => ({ id: s.id, zone: z, e: s.state, type: s.commercial_type, le: Date.parse(s.creation_date) || 0, ip: [...s.public_ips || [], s.public_ip].find(x => IP.test(x?.address || ''))?.address || '', moi: s.id === lire().id });
  const tous = async () => (await Promise.all(ZONES.map(async z => ((await api(`${I(z)}/servers?tags=${TAG}&per_page=50`)).servers || []).filter(s => s.tags?.includes(TAG)).map(s => resume(s, z))))).flat();

  /** Les serveurs qu'on peut louer tout de suite, avec le prix donné par Scaleway. */
  async function offres() {
    const vus = new Map();
    for (const z of ZONES) {
      const pages = async (p, k) => { const o = {}; for (let i = 1; i < 12; i++) { const x = (await api(`${I(z)}/products/servers${p}?per_page=50&page=${i}`))[k] || {}, n = Object.keys(x).filter(c => !(c in o)); if (!n.length) break; Object.assign(o, x); } return o; };
      const image = async t => { for (const l of ['ubuntu_noble', 'ubuntu_jammy']) { const x = ((await api(`/marketplace/v2/local-images?image_label=${l}&zone=${z}&type=${t}&page_size=50`)).local_images || []).filter(i => i.arch === 'x86_64' && i.zone === z); if (x.length) return x; } return []; };
      const [types, dispo, local, bloc] = await Promise.all([pages('', 'servers'), pages('/availability', 'servers'), image('instance_local'), image('instance_sbs')]);
      for (const [type, t] of Object.entries(types)) {
        if (vus.has(type) || t.arch !== 'x86_64' || t.gpu || t.end_of_service || !(t.hourly_price > 0) || !['available', 'scarce'].includes(dispo[type]?.availability)) continue;
        // Un disque dans le serveur part avec lui. À défaut, un disque à part, que la suppression efface aussi.
        const sien = l => l.find(i => i.compatible_commercial_types?.includes(type)), max = Math.min(t.volumes_constraint?.max_size || 0, t.per_volume_constraint?.l_ssd?.max_size || Infinity), l = max >= 2e10 && sien(local), b = !l && sien(bloc); if (!l && !b) continue;
        vus.set(type, { type, zone: z, image: (l || b).id, disque: l ? Math.max(t.volumes_constraint.min_size || 0, Math.min(max, 8e10)) : 4e10, genre: l ? 'l_ssd' : 'sbs_volume', ram: t.ram, coeurs: t.ncpus, heure: t.hourly_price });
      }
    }
    return trois([...vus.values()]);
  }
  const public_ = ({ type, ram, coeurs, disque, heure }) => ({ type, ram: Math.round(ram / 1.05e9), coeurs, disque: Math.round(disque / 1e9), heure });
  const prix = n => n.toLocaleString(undefined, { style: 'currency', currency: 'EUR', maximumFractionDigits: 4 }), mois = n => (n * 730).toLocaleString(undefined, { style: 'currency', currency: 'EUR' });

  const paire = () => new Promise((ok, non) => {
    for (const n of ['cle', 'cle.pub', 'connus', 'ssh.conf']) rmSync(F(n), { force: true }); mkdirSync(dossier(), { recursive: true, mode: 0o700 });
    execFile('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'working-bob', '-f', F('cle')], { windowsHide: true, timeout: 20000 }, e => {
      if (e) return non(new Error(e.code === 'ENOENT' ? 'sansssh' : 'heberreur'));
      writeFileSync(F('ssh.conf'), reglages(dossier()), { mode: 0o600 }); try { chmodSync(F('cle'), 0o600); } catch {}
      ok(readFileSync(F('cle.pub'), 'utf8'));
    });
  });
  const seul = async f => { if (occupe) refus('heboccupe'); occupe = true; try { return await f(); } finally { occupe = false; } };
  const serveurDe = async id => { if (!UUID.test(id || '')) refus('commande'); const s = (await tous()).find(s => s.id === id); if (!s) refus('hebabsent'); return s; };

  /** Efface un serveur, son adresse et ses disques, puis vérifie qu'il ne reste rien à payer. Ce qui résiste est noté, pour réessayer. */
  async function effacer(id, z) {
    const s = await api(`${I(z)}/servers/${id}`).then(d => d.server, absent);
    if (s) {
      const reste = [...Object.values(s.volumes || {}).map(v => [v.volume_type === 'sbs_volume' ? 'bloc' : 'disque', v.id, z]), ...(s.public_ips || []).filter(i => i.dynamic === false).map(i => ['adresse', i.id, z])];
      garder({ reste: [...(lire().reste || []).filter(x => !reste.some(y => y[1] === x[1])), ...reste] });
      if (s.state === 'running') await api(`${I(z)}/servers/${id}/action`, { m: 'POST', corps: { action: 'terminate' } });
      else if (['stopped', 'stopped in place'].includes(s.state)) await api(`${I(z)}/servers/${id}`, { m: 'DELETE' }).catch(absent);
      else refus('hebattend');
      for (let i = 0; ; i++) { if (await api(`${I(z)}/servers/${id}`).then(() => 0, e => { absent(e); return 1; })) break; if (i > 60) refus('hebattend'); await attends(pas); }
    }
    if (lire().id === id) { garder({ id: '', zone: '', ip: '' }); for (const n of ['cle', 'cle.pub', 'connus', 'ssh.conf']) rmSync(F(n), { force: true }); }
    await restes();
  }
  async function restes() {
    const ou = { bloc: z => `/block/v1/zones/${z}/volumes/`, disque: z => `${I(z)}/volumes/`, adresse: z => `${I(z)}/ips/` };
    for (const x of [...lire().reste || []]) {
      let parti = false;
      for (let i = 0; i < 6 && !parti; i++) {
        if (i) await attends(pas);
        await api(ou[x[0]](x[2]) + x[1], { m: 'DELETE' }).catch(e => { if (['hebcle', 'hebreseau'].includes(e.message)) throw e; });
        parti = await api(ou[x[0]](x[2]) + x[1]).then(d => (d.status || d.volume?.state) === 'deleted', e => { absent(e); return true; });
      }
      if (parti) garder({ reste: lire().reste.filter(y => y[1] !== x[1]) });
    }
    if (lire().reste?.length) refus('hebreste');
  }

  return {
    /** Les réglages SSH du serveur loué ici, pour cette adresse seulement. */
    conf: h => { const { ip } = lire(); return ip && h === 'bob@' + ip && existsSync(F('ssh.conf')) ? F('ssh.conf').replace(/\\/g, '/') : ''; },
    async etat() {
      if (!secret()) return { relie: false, id: lire().id || '' };
      const l = await tous(), moi = l.find(s => s.moi);
      if (moi && moi.ip !== lire().ip) garder({ ip: moi.ip });
      // Supprimé depuis le site de Scaleway : on l'oublie ici aussi.
      if (!moi && lire().id && !occupe) garder({ id: '', zone: '', ip: '' });
      return { relie: true, durable: coffre.sur(), l, reste: (lire().reste || []).length };
    },
    async relier(acces, cle) {
      acces = String(acces || '').trim(); cle = String(cle || '').trim(); if (!ACCES.test(acces) || !UUID.test(cle)) refus('hebforme');
      const d = await api('/iam/v1alpha1/api-keys/' + acces, { cle }).catch(e => { if (e.message === 'hebabsent') refus('hebcle'); throw e; }); if (!UUID.test(d.default_project_id || '')) refus('hebdroit');
      await api(`${I(ZONES[0])}/servers?per_page=1`, { cle });
      garder(coffre.sur() ? { cle: coffre.chiffrer(cle), clair: undefined, projet: d.default_project_id } : { cle: undefined, clair: cle, projet: d.default_project_id }); return true;
    },
    oublier() { garder({ cle: undefined, clair: undefined, projet: undefined }); return true; },
    async offres() { return (await offres()).map(public_); },
    /** Loue un serveur. Le prix est relu chez Scaleway juste avant la question : la page n'en décide pas. Rend false si la personne refuse. */
    louer: type => seul(async () => {
      if ((await tous()).some(s => s.moi)) refus('hebdeja');
      const o = (await offres()).find(x => x.type === type); if (!o) refus('hebstock');
      const p = public_(o);
      if (!await demander(L`Louer ce serveur chez Scaleway ?`, `${o.type} · ${L`${p.ram} Go de mémoire`} · ${L`${p.coeurs} cœurs`} · ${L`disque de ${p.disque} Go`}\n${L`${prix(o.heure)} de l’heure, soit environ ${mois(o.heure)} par mois.`}\n\n${L`Scaleway ajoute l’adresse Internet, le disque et les taxes. Il facture votre compte, à l’heure, jusqu’à ce que vous supprimiez le serveur, même si Working Bob est fermé.`}`, L`Louer`)) return false;
      const pub = await paire();
      const { server: s } = await api(`${I(o.zone)}/servers`, { m: 'POST', corps: { name: TAG, commercial_type: o.type, image: o.image, project: lire().projet, dynamic_ip_required: true, tags: [TAG], volumes: { 0: { size: o.disque, volume_type: o.genre } } } });
      garder({ id: s.id, zone: o.zone, ip: '' });
      try {
        await api(`${I(o.zone)}/servers/${s.id}/user_data/cloud-init`, { m: 'PATCH', texte: preparation(pub) });
        await api(`${I(o.zone)}/servers/${s.id}/action`, { m: 'POST', corps: { action: 'poweron' } });
      } catch (e) { await effacer(s.id, o.zone); throw e; }   // rien ne reste loué à moitié
      return true;
    }),
    eteindre: () => seul(async () => { const { id, zone } = lire(); if (!id) refus('hebabsent'); await api(`${I(zone)}/servers/${id}/action`, { m: 'POST', corps: { action: 'poweroff' } }); return true; }),
    allumer: () => seul(async () => { const { id, zone } = lire(); if (!id) refus('hebabsent'); await api(`${I(zone)}/servers/${id}/action`, { m: 'POST', corps: { action: 'poweron' } }); return true; }),
    /** `n` : travaux de nuit pas encore repris, que la suppression emporte. */
    supprimer: (id, n) => seul(async () => {
      const s = await serveurDe(id);
      if (!await demander(L`Supprimer ce serveur ?`, `${s.type}${s.ip ? ' · ' + s.ip : ''}\n\n${s.moi ? '' : L`Il a été loué depuis un autre ordinateur.` + ' '}${n > 0 ? L`Des travaux n’ont pas été repris : ils seront perdus.` + ' ' : ''}${L`Le serveur et ses disques sont effacés pour toujours. Scaleway arrête de le facturer.`}`, L`Supprimer`)) return false;
      await effacer(s.id, s.zone); return true;
    }),
    nettoyer: () => seul(async () => { await restes(); return true; }),
  };
}
