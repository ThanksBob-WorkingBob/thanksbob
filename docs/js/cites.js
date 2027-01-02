// Ce que la personne cite dans son message prend une couleur : un skill en violet, un fichier en bleu, une discussion en vert (demande du propriétaire).
// `h` : le texte déjà échappé. Rien ne s'ajoute ni ne s'enlève au texte lui-même.
const P = { sk: /^[/$][a-z0-9][\w-]*$/i };
/** `skills` : les noms connus. Un « /mot » qui n'en est pas un (un chemin, une commande) reste du texte. */
export const colorer = (h, skills = []) => String(h).replace(/@\[[^\]\n]{1,160}\]|(^|[\s(])(@[^\s@<>&()[\]]+|[/$][a-z0-9][\w-]*(?![\w/.-]))/gi, (t, av, mot) => {
  if (av === undefined && !mot) return `<span class="cit cfil">${t}</span>`;
  if (mot[0] !== '@') return P.sk.test(mot) && skills.includes(mot.slice(1)) ? `${av}<span class="cit csk">${mot}</span>` : t;
  const fin = /[.,;:!?]+$/.exec(mot)?.[0] || '', m = mot.slice(0, mot.length - fin.length);
  return /^@docs:.|^@.*[./]/.test(m) ? `${av}<span class="cit cfic">${m}</span>${fin}` : t;
});
