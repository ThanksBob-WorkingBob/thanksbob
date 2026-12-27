// Ce que le relais laisse partir chez l'hébergeur. La demande est relue une fois décodée, puis reconstruite :
// seules les formes connues passent, et une image doit être jointe (jamais une adresse à télécharger).
// Ce fichier n'appelle rien : il se teste seul (tests/controle.test.mjs).

const ROLES = ['system', 'user', 'assistant', 'tool'];
const IMAGE = /^data:image\/(?:png|jpeg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;
const objet = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const texte = (x: unknown): x is string => typeof x === 'string';

function contenu(c: unknown, image: boolean): { c: unknown; images: number } | null {
  if (texte(c)) return { c, images: 0 };
  if (!Array.isArray(c)) return null;
  let images = 0;
  const l = [];
  for (const p of c) {
    if (!objet(p)) return null;
    if (p.type === 'text' && texte(p.text)) l.push({ type: 'text', text: p.text });
    else if (p.type === 'image_url' && image && objet(p.image_url) && texte(p.image_url.url) && IMAGE.test(p.image_url.url)) { images++; l.push({ type: 'image_url', image_url: { url: p.image_url.url } }); }
    else return null;
  }
  return { c: l, images };
}

/** Messages reconstruits et nombre d'images, ou null si une forme est inconnue. */
export function messagesSurs(messages: unknown): { messages: Record<string, unknown>[]; images: number } | null {
  if (!Array.isArray(messages) || !messages.length || messages.length > 200) return null;
  let images = 0;
  const l = [];
  for (const m of messages) {
    if (!objet(m) || !texte(m.role) || !ROLES.includes(m.role)) return null;
    const s: Record<string, unknown> = { role: m.role };
    const appels = m.role === 'assistant' && m.tool_calls !== undefined;
    if (appels) {
      if (!Array.isArray(m.tool_calls) || m.tool_calls.length > 16) return null;
      const t = [];
      for (const a of m.tool_calls) {
        if (!objet(a) || !texte(a.id) || !objet(a.function) || !texte(a.function.name) || !texte(a.function.arguments)) return null;
        t.push({ id: a.id, type: 'function', function: { name: a.function.name, arguments: a.function.arguments } });
      }
      s.tool_calls = t;
    }
    // Une IA qui appelle un outil peut ne rien dire d'autre.
    const c = appels && (m.content === null || m.content === undefined) ? { c: '', images: 0 } : contenu(m.content, m.role === 'user');
    if (!c) return null;
    s.content = c.c; images += c.images;
    if (m.role === 'tool') { if (!texte(m.tool_call_id)) return null; s.tool_call_id = m.tool_call_id; }
    l.push(s);
  }
  return { messages: l, images };
}

/** Outils reconstruits (16 au plus), ou null si une forme est inconnue. */
export function outilsSurs(outils: unknown): Record<string, unknown>[] | null {
  if (outils === undefined || outils === null) return [];
  if (!Array.isArray(outils)) return null;
  const l = [];
  for (const o of outils.slice(0, 16)) {
    if (!objet(o) || o.type !== 'function' || !objet(o.function) || !texte(o.function.name) || !/^[\w-]{1,64}$/.test(o.function.name)) return null;
    const f = o.function;
    if (f.description !== undefined && !texte(f.description) || f.parameters !== undefined && !objet(f.parameters)) return null;
    l.push({ type: 'function', function: { name: f.name, ...texte(f.description) ? { description: f.description } : {}, ...objet(f.parameters) ? { parameters: f.parameters } : {} } });
  }
  return l;
}
