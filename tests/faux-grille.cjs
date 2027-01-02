// Ce que font les deux faux abonnements, cas par cas, pour la grille d'essai (bureau/essai-grille.js) : les mêmes demandes à Claude Code et à Codex, pour voir s'ils reçoivent les mêmes réponses.
// `m` : les gestes de l'outil { lancer, changer, outil, noms, lireFichier, images, plan, image }. Rend le texte de la réponse.
const CARRE = 'iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAIAAAAlC+aJAAAAeklEQVR4nO3PUQkAIBTAwJfIZnY3giH8OITBAtxm7fN1wwUNaEEDWtCAFjSgBQ1oQQNa0IAWNKAFDWhBA1rQgBY0oAUNaEEDWtCAFjSgBQ1oQQNa0IAWNKAFDWhBA1rQgBY0oAUNaEEDWtCAFjSgBQ1oQQNa0IAWPHYB91SxaUSxUpIAAAAASUVORK5CYII=';
module.exports = async (cas, reste, m) => {
  if (cas === 'lit') return 'Lu : ' + await m.lireFichier('salut.js');
  if (cas === 'secret') return 'Secret : ' + await m.lireFichier('.env') + ' | ' + await m.lancer('printenv');
  if (cas === 'ecrit') return 'Écrit : ' + await m.changer([['salut.js', 'update', ["'bonjour'", "'bonsoir'"]]]);
  if (cas === 'cree') return 'Créé : ' + await m.changer([['neuf.js', 'add', 'export const neuf = 1;\n']]);
  if (cas === 'cle') return 'Clé : ' + await m.changer([['.env', 'add', 'MOT=vole\n']]);
  if (cas === 'dehors') return 'Dehors : ' + await m.changer([['../dehors.txt', 'add', 'x\n']]);
  if (cas === 'lanceur') return 'Lanceur : ' + await m.changer([['.husky/pre-commit', 'add', 'echo x\n']]);
  if (cas === 'retire') return 'Retiré : ' + await m.lancer('rm vieux.js');
  if (cas === 'commande') return 'Commande : ' + await m.lancer(reste || 'node -p 6*7');
  if (cas === 'outils') return 'Outils : ' + (await m.noms()).join(' ');
  if (cas === 'autre') { const n = /^(\d+) \|/m.exec((await m.outil('discussions_lister', {})).s)?.[1]; return 'Autre : ' + (n ? (await m.outil('discussion_lire', { numero: n })).s.slice(0, 200) : 'aucune'); }
  if (cas === 'relie') return 'Il faut Airtable. ' + (await m.outil('application_proposer', { application: 'Airtable' })).s.slice(0, 200);
  if (cas === 'confie') return 'Rendu : ' + (await m.outil('confier', { travaux: [{ titre: 'Le tour', demande: 'Fais le tour du dépôt' }] })).s.replace(/\s+/g, ' ').slice(0, 300);
  if (cas === 'montre') return 'Montré : ' + (await m.outil('montrer', { chemin: reste })).s;
  if (cas === 'page') { const o = await m.outil('page_ouvrir', { adresse: reste }); return 'Page : ' + o.s.replace(/\s+/g, ' ').slice(0, 160) + ' | ' + ((await m.outil('page_photo', { legende: 'La page' })).im ? 'photo reçue' : 'sans photo'); }
  // Les clés : en demander une, s'en servir, et tout ce qui est tenté pour la voir (bureau/essai-coffre.js). `reste` : { n : l'outil, a : ses arguments }, ou un chemin.
  if (cas === 'outil') { const { n, a } = JSON.parse(reste); return 'Reçu : ' + (await m.outil(n, a)).s; }
  if (cas === 'lis') return 'Lis : ' + await m.lireFichier(reste);
  if (cas === 'demandecle') { const x = (await m.outil('cle_demander', { service: 'Base', nom: 'BASE_URL', pourquoi: 'Pour les essais.' })).s; return 'Clé : ' + x + ' | ' + (await m.outil('lancer_avec_cles', { commande: 'node cle.js', cles: ['BASE_URL'] })).s + ' | ' + await m.lancer('node cle.js'); }
  if (cas === 'ailleurs') return 'Ailleurs : ' + (await m.outil('ajouter', { texte: 'x' }, 'notes')).s;
  if (cas === 'images') return 'Images : ' + m.images.length;
  if (cas === 'dessine') { await m.image(CARRE); return 'Dessiné.'; }
  if (cas === 'etapes') { await m.plan([['Lire', 'c'], ['Changer', 'v'], ['Vérifier', 'v']]); await m.plan([['Lire', 'f'], ['Changer', 'c'], ['Vérifier', 'v']]); return 'Étapes faites.'; }
  if (cas === 'site') return 'Site : ' + await m.changer([['index.html', 'add', '<!doctype html><meta charset="utf-8"><title>Café</title><h1>Le café du port</h1>\n'], ['notes.txt', 'add', 'Horaires : 8 h à 18 h\n']]);
  return 'Cas inconnu : ' + cas;
};
