"""Bob en guerrier, pour Working Bob : le même corps et le même pelage que bob.py, en noir bleuté, avec son armure.

    python guerrier.py sortie.png [taille] [qualité] [fichier.blend] [visage]   # une image, et la scène à ouvrir dans Blender
    python guerrier.py couches dossier [taille] [qualité] [noms]                # toutes les couches, dont guerrier_images.py tire les images

Visages : rire, dodo, surprise, clin, pense. Rien n'est redessiné : bob.py donne la forme, le sens du poil et l'éclairage de base ; ici, les teintes, le regard et l'équipement.
Repères : ceux du dessin, un carré de 1932 points, y vers le bas.
"""
import math, os, sys
import bpy
import numpy as np
import bob as B
from bob import v2, monde, fils, objet, poser, courbe, dedans, lin
from scipy.spatial import cKDTree

NUIT, VIF, CLAIR = (11, 16, 38), (77, 104, 255), (150, 172, 255)      # les deux couleurs du logo, et un reflet
B.BLEU, B.HOUPPE, B.JOUE, B.PALE = (17, 22, 50), (58, 82, 230), (20, 27, 64), np.array(lin((70, 90, 190)))
INC = math.atan2(842 - 957, 1177 - 736)                                # la tête est penchée : le bandeau suit les yeux


# ---------- Matières ----------
def acier(nom, coul, rug=.32, metal=1., emission=0, eclat=0):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(coul), 1); b.inputs['Roughness'].default_value = rug; b.inputs['Metallic'].default_value = metal
    if eclat: b.inputs['Coat Weight'].default_value = eclat; b.inputs['Coat Roughness'].default_value = .12
    if emission: b.inputs['Emission Color'].default_value = (*lin(coul), 1); b.inputs['Emission Strength'].default_value = emission
    return m


# ---------- Pièces posées sur le corps ----------
def plaque(vol, contour, nom, m, haut=.030, ep=.016, bord=16, pas=4., cotes=0):
    """Une plaque qui épouse le corps : bombée, au bord arrondi. contour : points du dessin ; cotes : largeur des lames verticales."""
    P = np.array(contour, float); mn, mx = P.min(0) - pas, P.max(0) + pas
    X, Y = np.meshgrid(np.arange(mn[0], mx[0], pas), np.arange(mn[1], mx[1], pas)); k = dedans(P, X, Y) & (vol.lire(vol.dist, np.stack([X, Y], -1).reshape(-1, 2)).reshape(X.shape) > 1)
    q = np.stack([X[k], Y[k]], -1); dc, ic = cKDTree(vol.contour).query(q); pres = dc < pas * 1.6; z = vol.contour[ic[pres]]; q[pres] = z + (q[pres] - z) / np.maximum(dc[pres], 1e-6)[:, None] * .7 # au bord du corps, on suit son contour
    D = dense(P, 1.2); d, i = cKDTree(D).query(q); net = (d < pas * .75) & ~pres; q[net] = D[i[net]]; d = np.where(net, 0, d) # et le bord de la plaque reste net
    s, n = vol.surface(q)
    r = np.clip(d / bord, 0, 1); haut = haut + (.012 * np.sqrt(np.clip(1 - (2 * ((q[:, 0] - 895) / cotes % 1) - 1) ** 2, 0, 1)) - .008) * np.clip(d / 30, 0, 1) if cotes else np.full(len(q), haut); V = s + n * (haut - ep * .8 + ep * np.sqrt(1 - (1 - r) ** 2))[:, None]
    id_ = -np.ones(X.shape, int); id_[k] = np.arange(k.sum()); a, b, c, e = id_[:-1, :-1], id_[:-1, 1:], id_[1:, 1:], id_[1:, :-1]; ok = np.minimum(np.minimum(a, b), np.minimum(c, e)) >= 0
    return objet(nom, poser(V, vol.nom, 'repos', 0), np.stack([a[ok], e[ok], c[ok], b[ok]], -1), m)


def dense(P, pas=3.):
    l = []
    for a, b in zip(P, np.roll(P, -1, 0)): n = max(1, int(np.linalg.norm(b - a) / pas)); l += [a + (b - a) * t for t in np.linspace(0, 1, n, endpoint=False)]
    return np.array(l)


def cordon(vol, pts, nom, m, r=.007, haut=.042, ferme=False):
    """Un fil épais posé sur le corps."""
    p = dense(np.array(pts, float), 6.) if ferme else np.array(pts, float)
    if ferme: p = np.concatenate([p, p[:2]])
    p = p[vol.lire(vol.dist, p) > .5]
    if len(p) < 2: return # caché derrière le corps
    s, n = vol.surface(p); fils(nom, poser((s + n * haut)[None], vol.nom, 'repos', 0), np.full(len(p), r), m)


def rivet(vol, x, y, m, r=.011, haut=.040):
    s, n = vol.surface(v2(x, y)[None]); V, F = B.sphere(s[0] + n[0] * haut, (r, r, r)); objet('rivet', poser(V, vol.nom, 'repos', 0), F, m)


def bande(vol, a, b, larg, creux, nom, m, haut=.034, n=220, k=17, bord=.010):
    """Une bande de tissu ou d'acier d'un bord à l'autre du corps, entre deux points ; creux : elle descend au milieu, comme autour d'une tête ronde."""
    a, b = v2(*a), v2(*b); t = (b - a) / np.linalg.norm(b - a); o = v2(-t[1], t[0]); u = np.linspace(0, 1, 1200); axe = a + (b - a) * u[:, None] + o * (creux * (1 - (2 * u - 1) ** 2))[:, None]
    L = []
    for v in np.linspace(-1, 1, k): # chaque fil de la bande va d'un contour à l'autre
        q = axe + o * larg * v; g = np.nonzero(vol.lire(vol.dist, q) > 1.2)[0]; w = q[np.linspace(g[0], g[-1], n).astype(int)]; s, nn = vol.surface(w); L.append(s + nn * (haut - bord * abs(v) ** 6))
    V = np.array(L).reshape(-1, 3); F = [(i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1) for i in range(k - 1) for j in range(n - 1)]
    return objet(nom, poser(V, vol.nom, 'repos', 0), F, m), axe, o


def tube(P, r, nom, m, k=28):
    """Un tube le long de points de l'espace ; r : rayon à chaque point, ou (largeur, épaisseur)."""
    P = np.array(P, float); t = np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True); f = np.array([0, 1., 0]); c = np.cross(t, f); c /= np.linalg.norm(c, axis=1, keepdims=True); r = np.broadcast_to(np.array(r, float).reshape(-1, 1) if np.ndim(r) < 2 else r, (len(P), 2 if np.ndim(r) == 2 else 1)); an = np.linspace(0, 2 * math.pi, k, endpoint=False)
    V = np.concatenate([p + np.cos(an)[:, None] * c[i] * r[i, 0] + np.sin(an)[:, None] * f * r[i, -1] for i, p in enumerate(P)]); n = len(P)
    F = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n - 1) for j in range(k)] + [tuple(range(k)), tuple(range((n - 1) * k, n * k))]
    return objet(nom, V, F, m)


# ---------- Le regard ----------
def visage(corps, mine=None):
    """Yeux mi-clos en biais et bouche droite : ceux du logo de Working Bob. mine : rire, dodo, surprise, clin, pense."""
    e = B.T / 2; P = lambda V: poser(np.asarray(V), 'corps', 'repos', 0); ca, sa = math.cos(INC), math.sin(INC); tour = lambda V: np.stack([V[:, 0] * ca + V[:, 2] * sa, V[:, 1], -V[:, 0] * sa + V[:, 2] * ca], -1)
    trait = lambda q, r, haut=.024: (lambda s, n: fils('trait', P((s + n * haut)[None]), np.array(r), M['trait']))(*corps.surface(np.array(q, float)))
    for i, ((x, y), a, b) in enumerate(B.OEILS):
        if mine in ('rire', 'dodo') or mine == 'clin' and i: # œil fermé : un arc
            u = np.linspace(-1, 1, 25); k = -.8 if mine == 'dodo' else 1; q = [(x + 52 * v * ca - k * (34 * v * v - 22) * sa, y + 52 * v * sa + k * (34 * v * v - 22) * ca) for v in u]; trait(q, .0092 * (1 - .45 * abs(u) ** 3)); continue
        s, n = corps.surface(v2(x, y)[None]); g = 1.12 if mine == 'surprise' else 1; a, b = a * 1.22 * g / e, b * 1.28 * g / e; c = s[0] + n[0] * .016; sg = 1 if i == 0 else -1 # sg : vers le nez
        V, F = B.sphere(np.zeros(3), (a, .036, b)); f = lambda x: {None: .16 * b, 'clin': .16 * b, 'pense': (.30 if i else -.02) * b, 'surprise': 2 * b}[mine] - sg * x * (.25 if mine == 'pense' else .50) * b
        pli = f(V[:, 0] / a); V[:, 2] = np.minimum(V[:, 2], pli); objet('oeil', P(tour(V) + c), F, M['oeil']) # la paupière : une coupe droite, plus basse du côté du nez
        dx, dz = (.012, .014) if mine == 'surprise' else (-.012, -.012); V, F = B.sphere(c + [dx, -.040, dz], (.0085, .004, .0085)); objet('reflet', P(V), F, M['coeur'])
        if mine == 'surprise': continue
        u = np.linspace(-1.16, 1.16, 30); l = tour(np.stack([u * a, np.full(30, -.050) + .022 * u * u, f(u) - .001], -1)) # la paupière elle-même, un bourrelet sombre
        fils('paupière', P(l + c)[None], .0150 * np.sqrt(np.clip(1.02 - (u / 1.17) ** 2, .02, 1)), M['cuir'])
    m, t0, o0 = v2(1000, 984), v2(ca, sa), v2(-sa, ca)
    if mine in ('rire', 'surprise', 'dodo'): # bouche ouverte, cernée de bleu
        an = np.linspace(0, 2 * math.pi, 65); q = {'surprise': lambda k: m + t0 * 27 * math.cos(k) + o0 * 34 * math.sin(k), 'dodo': lambda k: m + t0 * 17 * math.cos(k) + o0 * 19 * math.sin(k),
            'rire': lambda k: m + t0 * 66 * math.cos(k) + o0 * (62 * math.sin(k) if math.sin(k) > 0 else -10 * math.sin(k)) - o0 * 18}[mine]
        C = [q(k) for k in an]; s, n = corps.surface(np.array([m + o0 * (10 if mine == 'rire' else 0)] + C[:-1])); objet('bouche', P(s + n * .018), [(0, 1 + i, 1 + (i + 1) % 64) for i in range(64)], M['gorge']); trait(C, [.0062] * 65)
        return
    u = np.linspace(-1, 1, 160); q = m + t0 * (u * (34 if mine == 'pense' else 50) + (14 if mine == 'pense' else 0))[:, None]
    if mine == 'clin': q = q - o0 * (np.clip(u, 0, 1) ** 2 * 16)[:, None] # un coin qui remonte
    s, n = corps.surface(q); L = s + n * .024
    for k in (0, math.pi): fils('bouche', P((L + np.stack([0 * u, np.sin(u * 34 + k), np.cos(u * 34 + k)], -1) * .0046)[None]), .0054 * np.clip(1 - u ** 12, .1, 1), M['trait'])


# ---------- L'armure ----------
PIECES = ('sabre', 'pans', 'rang2', 'rang1', 'rang0', 'etoile', 'bandeau', 'brassard_g', 'brassard_d')
def armure(pieces=PIECES):
    corps = B.VOL['corps']
    # Plastron : trois rangs de lames lacées qui font le tour du corps, comme une armure de samouraï. Les bras passent devant.
    x0, l = 895, 700; f = lambda y, c, u: np.stack([x0 + l * u, y + c * (1 - u * u) - 40 * u * abs(u) * .6], -1); u = np.linspace(-1, 1, 90)
    rangs = [(1112, 128, 62), (1218, 128, 70), (1324, 134, 78)]
    for i, (y, h, c) in reversed(list(enumerate(rangs))):
        if f'rang{i}' not in pieces: continue
        z = .058 - .010 * i; plaque(corps, np.concatenate([f(y, c, u), f(y + h, c * 1.08, u)[::-1]]), f'rang {i}', M['lame'], haut=z, ep=.020, cotes=52)
        cordon(corps, f(y + h - 14, c * 1.08, u), 'liseré', M['vif'], .0055, z + .010)
        if not i: cordon(corps, f(y + 13, c, u), 'liseré', M['vif'], .0055, z + .010)
        if i: # laçage : des croisillons bleus tiennent chaque rang à celui du dessus
            for x in np.arange(-.90, .91, .124):
                for sg in (-1, 1): a = np.stack([x + sg * np.linspace(-.020, .020, 14), np.linspace(20, 54, 14)], -1); cordon(corps, np.concatenate([f(y + q[1], c, q[:1]) for q in a]), 'lacet', M['tresse'], .0062, z + .012)
    if 'etoile' in pieces:
        # L'étoile de Bob, forgée et allumée
        (ox, oy), rx, ry = (1026, 1236), 96, 110; k = np.linspace(0, 2 * math.pi, 96, endpoint=False); f = lambda a: np.sign(np.cos(a)) * abs(np.cos(a)) ** 3.0; g = lambda a: np.sign(np.sin(a)) * abs(np.sin(a)) ** 3.0
        R = np.array([[math.cos(-.06), -math.sin(-.06)], [math.sin(-.06), math.cos(-.06)]]); et = lambda s: v2(ox, oy) + np.stack([rx * s * f(k), ry * s * g(k)], -1) @ R.T
        plaque(corps, et(1.30), 'monture', M['noir'], haut=.076, ep=.018, bord=9, pas=2.5); plaque(corps, et(1), 'étoile', M['etoile'], haut=.090, ep=.022, bord=16, pas=2.)
    if 'bandeau' in pieces:
        # Bandeau, noué sur le côté, avec sa plaque
        _, axe, o = bande(corps, (380, 872), (1420, 600), 46, 26, 'bandeau', M['tissu'], haut=.040); t = axe[610] - axe[590]; t /= np.linalg.norm(t)
        c = axe[600] + t * 22; q = lambda a, b: c + t * a + o * b; pl = [q(*x) for x in ((-176, -60), (176, -60), (196, -40), (196, 40), (176, 60), (-176, 60), (-196, 40), (-196, -40))]
        plaque(corps, pl, 'plaque du front', M['acier'], haut=.066, ep=.022, bord=13, pas=3.)
        for a in (-165, 165):
            for b in (-34, 34): rivet(corps, *q(a, b), M['clair'], .0085, .068)
        # sur la plaque, l'invite du terminal : >_
        cordon(corps, [q(-62 + 44 * min(s, 2 - s), -30 + 30 * s) for s in np.linspace(0, 2, 41)], 'invite', M['trait'], .0088, .072); cordon(corps, [q(8 + 60 * s, 30) for s in np.linspace(0, 1, 20)], 'invite', M['trait'], .0088, .072)
    if 'pans' in pieces:
        # les pans du bandeau flottent derrière la tête
        for dep, lg, on, ph, larg in (((1300, 640), 500, 34, 0, 40), ((1296, 676), 430, 40, 1.3, 36)):
            u = np.linspace(0, 1, 90); d = v2(.965, -.10 if ph == 0 else .16); w = v2(*dep) + d * (u * lg)[:, None] + v2(-d[1], d[0]) * (on * np.sin(u * 7.2 + ph) * u ** .7)[:, None]; g = np.gradient(w, axis=0); g /= np.linalg.norm(g, axis=1, keepdims=True); nn = np.stack([-g[:, 1], g[:, 0]], -1); V = []
            for j in np.linspace(-1, 1, 9): z = monde(w + nn * (larg * (.62 + .45 * u) * j)[:, None] + g * (np.where(u > .93, (u - .93) / .07, 0) * -34 * (1 - abs(j)))[:, None]); V.append(np.stack([z[:, 0], .10 + .06 * np.sin(u * 9 + ph + j * .5), z[:, 1]], -1))
            o_ = objet('pan', poser(np.array(V).reshape(-1, 3), 'corps', 'repos', 0), [(i * 90 + s, (i + 1) * 90 + s, (i + 1) * 90 + s + 1, i * 90 + s + 1) for i in range(8) for s in range(89)], M['tissu']); x = o_.modifiers.new('e', 'SOLIDIFY'); x.thickness = .008
    # Brassards
    for nom, a, b, l in (('gauche', (300, 1300), (520, 1392), 50), ('droit', (1400, 940), (1660, 1130), 50)):
        if 'brassard_' + nom[0] not in pieces: continue
        v = B.VOL[nom]; _, ax, oo = bande(v, a, b, l, 0, 'brassard', M['acier'], haut=.034)
        for s in (-1, 1): cordon(v, ax[::12] + oo * (l - 9) * s, 'liseré', M['vif'], .0052, .040)
        cordon(v, ax[::12], 'lien', M['cuir'], .0085, .036)
    if 'sabre' in pieces: sabre()


def sabre():
    """Le sabre, dans le dos : la poignée dépasse d'un côté, le bout du fourreau de l'autre."""
    a, d = v2(262, 176), v2(.675, .738); d = d / np.linalg.norm(d); y0 = .55
    pt = lambda s, dy=0: np.array([*monde(a + d * s), 0])[[0, 2, 1]] + [0, y0 + dy, 0]; e = B.T / 2
    tube([pt(s) for s in np.linspace(0, 380, 40)], .036, 'poignée', M['cuir']); tube([pt(s) for s in np.linspace(-22, 8, 6)], [.030, .040, .043, .043, .041, .038], 'pommeau', M['acier'])
    for sg in (1, -1): # la tresse
        s = np.linspace(14, 372, 400); an = sg * s / 372 * 2 * math.pi * 4.5; c = np.cross([d[0], 0, -d[1]], [0, 1, 0]); fils('tresse', np.array([pt(x) + (c * math.cos(k) + np.array([0, -1, 0]) * math.sin(k)) * .038 for x, k in zip(s, an)])[None], np.full(400, .0095), M['tresse'])
    tube([pt(s) for s in (382, 386, 400, 404)], [(.086, .070), (.094, .078), (.094, .078), (.086, .070)], 'garde', M['acier'], 48); tube([pt(s) for s in (377, 409)], [.052, .052], 'collier', M['vif'])
    tube([pt(s) for s in np.linspace(404, 2130, 60)], np.r_[np.full(56, .046), .044, .040, .032, .018], 'fourreau', M['laque']); tube([pt(s) for s in np.linspace(2010, 2036, 4)], [.050] * 4, 'bague', M['vif'])


M = {}
def matieres():
    M.update(acier=acier('acier', (52, 62, 108), .30), lame=acier('lame', (34, 42, 84), .28, eclat=.35), clair=acier('acier clair', (176, 190, 240), .25), noir=acier('acier noir', (20, 25, 54), .4), cuir=acier('cuir', (14, 18, 40), .6, 0), laque=acier('laque', (16, 21, 50), .25, 0, eclat=.6),
             tissu=acier('tissu', (42, 62, 214), .75, 0), tresse=acier('tresse', (58, 82, 236), .7, 0), vif=acier('liseré', VIF, .4, 0, 1.1), trait=acier('trait', (120, 146, 255), .4, 0, .9), oeil=acier('oeil', VIF, .3, 0, .95), gorge=acier('gorge', (8, 11, 28), .7, 0), coeur=acier('coeur', (214, 224, 255), .3, 0, .9), etoile=acier('étoile', (88, 116, 255), .3, 0, .85))


def lumiere():
    """Plus sombre, avec deux contre-jours bleus qui détachent le poil du fond."""
    w = bpy.context.scene.world.node_tree.nodes['Background'].inputs; w[0].default_value = (.55, .66, 1, 1); w[1].default_value = .6
    for nom, e, c in (('clé', 125, (.90, .93, 1)), ('contre', 210, (.42, .53, 1)), ('contre g', 150, (.42, .53, 1))): l = bpy.data.objects[nom].data; l.energy = e; l.color = c


def guerrier(taille=640, qualite=16, poils=1., parties=tuple(B.PARTIES), pieces=PIECES, mine=None):
    """parties : morceaux du corps à construire ; pieces : l'équipement."""
    B.scene(taille, qualite); matieres(); B.rng = np.random.default_rng(7)
    for nom in B.PARTIES:
        if nom not in B.VOL: B.VOL[nom] = B.Volume(nom)
        if nom not in parties: continue
        v = B.VOL[nom]; V, F = v.peau(); objet('peau ' + nom, poser(V, nom, 'repos', 0), F, B.MAT['peau'], teinte=np.clip(B.au_point(B.lecture(nom)[0], v.points) * .9, 0, 1)); B.pelage(v, 'repos', 0, poils)
    if 'corps' in parties: visage(B.VOL['corps'], mine)
    lumiere(); armure(pieces)


CORPS = tuple(p for p in B.PARTIES if p != 'droit'); TORSE = tuple(p for p in CORPS if p != 'gauche'); SANS = tuple(p for p in PIECES if p not in ('brassard_d', 'sabre'))
# Pour l'app : comme les couches de bob.py. Pour l'animation du site : Bob sans rien, ses bras, puis chaque pièce seule.
COUCHES = {'entier': (tuple(B.PARTIES), PIECES, None), 'corps': (CORPS, SANS, None), 'bras': (('droit',), ('brassard_d',), None), **{m: (CORPS, SANS, m) for m in ('rire', 'dodo', 'surprise', 'clin', 'pense')},
           'nu': (TORSE, (), None), 'bras_nus': (('gauche', 'droit'), (), None), **{p: ((), (p,), None) for p in PIECES}}
if __name__ == '__main__':
    a = sys.argv[1:] + [None] * 5
    if a[0] == 'couches':
        for nom, (parties, pieces, mine) in COUCHES.items():
            if a[4] and nom not in a[4].split(','): continue
            guerrier(int(a[2] or 1280), int(a[3] or 40), 1., parties, pieces, mine)
            if mine: B.cadrer(*B.VISAGE)
            B.rendre(f'{a[1]}/{nom}.png')
    else:
        guerrier(int(a[1] or 640), int(a[2] or 16), mine=a[4])
        if a[3]: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[3]), compress=True)
        B.rendre(a[0] or 'guerrier.png')
