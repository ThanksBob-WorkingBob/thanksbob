"""Bob en 3D : corps, pelage, visage et logo brodé, construits puis animés par ce programme dans Blender.

    pip install bpy pillow scipy      # Blender 5, sans fenêtre
    python bob.py repos sortie.png [taille] [qualité] [instant 0..1]
    python bob.py couches dossier [taille] [qualité] [noms]  # les quatre rendus dont images.py tire les images de l'app et du site

Poses : repos, invite, rire, salut. Visages, sur le corps au repos : dodo, surprise, clin, pense. La teinte et le sens de chaque poil viennent du dessin (dessin.webp). Les repères sont ceux du dessin d'origine : un carré de 1932 points, y vers le bas.
"""
import math, os, sys
import bpy
import numpy as np
from PIL import Image, ImageFilter
from scipy.sparse import coo_matrix
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree

T = 1932
CADRE = 2.24 # largeur filmée : le dessin fait 2, le reste laisse bouger les bras et la houppette
rng = np.random.default_rng(7)
v2 = lambda *p: np.array(p, float)
monde = lambda p: np.stack([(p[..., 0] - T / 2) / (T / 2), (T / 2 - p[..., 1]) / (T / 2)], -1)

# ---------- Contours, relevés sur le dessin ----------
CORPS = [(1345, 30), (1420, 42), (1500, 85), (1560, 150), (1590, 230), (1593, 310), (1572, 390), (1528, 458), (1460, 515), (1370, 556), (1302, 600), (1277, 650), (1292, 705), (1350, 775), (1400, 845), (1445, 930), (1485, 1040), (1515, 1150), (1537, 1270), (1540, 1400), (1518, 1530), (1465, 1640), (1395, 1720), (1290, 1780), (1140, 1818), (960, 1832), (780, 1820), (620, 1788), (480, 1735), (375, 1650), (305, 1560), (262, 1440), (250, 1320), (268, 1200), (304, 1080), (352, 960), (408, 850), (480, 740), (560, 620), (640, 502), (740, 398), (860, 310), (1000, 250), (1150, 220), (1280, 210), (1365, 185), (1410, 150), (1414, 108), (1390, 65)]
MECHE = [(585, 522), (520, 522), (440, 562), (384, 632), (357, 730), (368, 820), (410, 890), (520, 900), (610, 780), (590, 680), (556, 630), (556, 570)]
BRAS_G = [(500, 1160), (420, 1182), (346, 1240), (294, 1330), (278, 1410), (302, 1470), (360, 1488), (430, 1463), (488, 1390), (520, 1300), (530, 1210)]
BRAS_D = [(1366, 1045), (1382, 985), (1440, 918), (1500, 882), (1565, 868), (1622, 880), (1662, 925), (1672, 985), (1655, 1052), (1612, 1120), (1560, 1172), (1512, 1205), (1460, 1195), (1405, 1140), (1372, 1092)]
ovale = lambda x, y, a, b: [(x + a * math.cos(k), y + b * math.sin(k)) for k in np.linspace(0, 2 * math.pi, 24, endpoint=False)]
PIED_G, PIED_D = ovale(642, 1812, 130, 78), ovale(1190, 1808, 132, 78)
# nom : contour, épaisseur, avancée vers nous, poils par unité de surface, longueur
PARTIES = {'corps': (CORPS, .80, 0, 1, 1), 'meche': (MECHE, .7, .10, 1, .9), 'gauche': (BRAS_G, .9, -.47, 1.15, .8),
           'droit': (BRAS_D, .9, -.30, 1.15, .8), 'pied_g': (PIED_G, 1, -.04, 1.5, .3), 'pied_d': (PIED_D, 1, -.04, 1.5, .3)}
# Sens du poil : point, direction
SENS = [((1450, 60), (-.8, -.6)), ((1545, 160), (-.5, -.9)), ((1540, 330), (.25, -1)), ((1380, 470), (.9, -.45)), ((1250, 330), (1, -.12)), ((1050, 330), (.95, -.3)), ((850, 420), (.85, -.5)),
        ((1150, 560), (.95, .1)), ((700, 560), (.72, -.7)), ((560, 740), (-.45, .9)), ((900, 640), (.55, .5)), ((1200, 680), (.6, .8)), ((450, 950), (-.4, .92)), ((800, 850), (-.12, 1)), ((1080, 850), (.25, .97)), ((1330, 900), (.5, .87)),
        ((300, 1300), (-.28, .96)), ((650, 1200), (-.15, 1)), ((960, 1300), (0, 1)), ((1300, 1200), (.2, 1)), ((1480, 1300), (.2, .98)), ((400, 1650), (.1, 1)), ((960, 1700), (0, 1)), ((1400, 1650), (0, 1))]
SENS_PARTIE = {'meche': (.35, -.94), 'gauche': (-.62, .78), 'droit': (.75, -.66), 'pied_g': (-.1, 1), 'pied_d': (.1, 1)}
OEILS = [((736, 957), 47, 53), ((1177, 842), 44, 49)]
JOUES = [((690, 1068), 88), ((1272, 922), 84)]
LOGO = {'yeux': [(74, 110), (182, 110)], 'rayons': (20, 27), 'sourire': ((94, 146), (128, 190), (162, 146)), 'trait': 8.5} # le visage du logo, dans un carré de 256
# Couleurs de Bob : le dessin donne les ombres et le sens du poil, ces teintes remplacent les siennes.
BLEU, HOUPPE, JOUE, REFLET = (24, 56, 255), (92, 150, 255), (158, 186, 255), (150, 180, 255)
PIVOT = {'droit': (1425, 1110), 'gauche': (490, 1200)}


def courbe(P, n=12):
    P = np.array(P, float); l = []
    for i in range(len(P)):
        a, b, c, d = P[i - 1], P[i], P[(i + 1) % len(P)], P[(i + 2) % len(P)]
        for t in np.linspace(0, 1, n, endpoint=False):
            l.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(l)


def dedans(P, X, Y):
    r = np.zeros(X.shape, bool); q = np.roll(P, -1, 0)
    for (x1, y1), (x2, y2) in zip(P, q):
        if y1 != y2: r ^= ((y1 > Y) != (y2 > Y)) & (X < (x2 - x1) * (Y - y1) / (y2 - y1) + x1)
    return r


class Volume:
    """Gonfle un contour : un disque devient une sphère."""
    def __init__(s, nom):
        P, ep, s.recul, s.dens, s.long = PARTIES[nom]; s.nom = nom; P = s.contour = courbe(P)
        s.mn, s.mx = P.min(0) - 12, P.max(0) + 12; s.n = 420; s.pas = (s.mx - s.mn).max() / s.n
        gx, gy = [np.arange(int(k / s.pas) + 1) * s.pas for k in s.mx - s.mn]; X, Y = np.meshgrid(gx + s.mn[0], gy + s.mn[1])
        s.X, s.Y, s.m = X, Y, dedans(P, X, Y); u = np.zeros(X.shape); h2 = (s.pas / (T / 2)) ** 2
        id_ = -np.ones(X.shape, int); id_[s.m] = np.arange(s.m.sum()); n = s.m.sum(); y, x = np.nonzero(s.m); l, c = [np.arange(n)], [np.arange(n)]; val = [np.full(n, 4.)]
        for a, b in ((0, 1), (0, -1), (1, 0), (-1, 0)): v = id_[y + a, x + b]; k = v >= 0; l.append(np.arange(n)[k]); c.append(v[k]); val.append(np.full(k.sum(), -1.))
        u[s.m] = spsolve(coo_matrix((np.concatenate(val), (np.concatenate(l), np.concatenate(c))), (n, n)).tocsc(), np.full(n, 4 * h2))
        s.dist = np.where(s.m, 1, -1) * cKDTree(s.contour).query(np.stack([X, Y], -1).reshape(-1, 2))[0].reshape(X.shape) # distance au contour
        s.u = u; s.ep = ep

    def lire(s, G, p):
        f = (p - s.mn) / s.pas; i = np.clip(f.astype(int), 0, [G.shape[1] - 2, G.shape[0] - 2]); t = f - i; x, y = i[..., 0], i[..., 1]; a, b = t[..., 0], t[..., 1]
        return G[y, x] * (1 - a) * (1 - b) + G[y, x + 1] * a * (1 - b) + G[y + 1, x] * (1 - a) * b + G[y + 1, x + 1] * a * b

    def surface(s, p):
        """Point et normale de la face avant, pour des points du dessin."""
        gy, gx = np.gradient(s.u, s.pas / (T / 2)); u = np.maximum(s.lire(s.u, p), 1e-6); h = np.sqrt(u) * s.ep
        n = np.stack([-s.lire(gx, p) * s.ep / (2 * np.sqrt(u)), -np.ones(len(p)), s.lire(gy, p) * s.ep / (2 * np.sqrt(u))], -1)
        w = monde(p); return np.stack([w[:, 0], s.recul - h, w[:, 1]], -1), n / np.linalg.norm(n, axis=1, keepdims=True)

    def peau(s):
        id_ = -np.ones(s.X.shape, int); id_[s.m] = np.arange(s.m.sum()); k = s.m.sum(); p = np.stack([s.X[s.m], s.Y[s.m]], -1); h = np.sqrt(np.maximum(s.u[s.m], 0)) * s.ep
        m = np.pad(s.m, 1); bord = ~(m[:-2, 1:-1] & m[2:, 1:-1] & m[1:-1, :-2] & m[1:-1, 2:])[s.m]; p[bord] = s.contour[cKDTree(s.contour).query(p[bord])[1]]; h[bord] = 0; w = monde(p); s.points = np.concatenate([p, p])
        a, b, c, d = id_[:-1, :-1], id_[:-1, 1:], id_[1:, 1:], id_[1:, :-1]; ok = (np.minimum(np.minimum(a, b), np.minimum(c, d)) >= 0); f = np.stack([a[ok], d[ok], c[ok], b[ok]], -1)
        return np.concatenate([np.stack([w[:, 0], s.recul - h, w[:, 1]], -1), np.stack([w[:, 0], s.recul + h * .8, w[:, 1]], -1)]), np.concatenate([f, f[:, ::-1] + k])


lin = lambda c: tuple((np.array(c) / 255) ** 2.2)
DESSIN = np.asarray(Image.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dessin.webp')).convert('RGBA')).astype(np.float32) / 255
K = DESSIN.shape[0] / T


def flou(G, r):
    f = lambda g: np.asarray(Image.fromarray(g.astype(np.float32), 'F').filter(ImageFilter.GaussianBlur(r)))
    try: return np.stack([f(G[..., i]) for i in range(G.shape[2])], -1) if G.ndim == 3 else f(G)
    except ValueError: # PIL ancien : pas de flou sur les nombres à virgule
        x = np.arange(-int(3 * r), int(3 * r) + 1); k = np.exp(-x ** 2 / (2 * r * r)); k /= k.sum(); g = G
        for a in (0, 1): g = np.apply_along_axis(lambda l: np.convolve(l, k, 'same'), a, g)
        return g


LUS = {}
def lecture(nom):
    """Teinte et axe du poil d'une partie, lus sur le dessin sans les yeux, la bouche, l'ancienne étoile ni les autres parties."""
    if nom in LUS: return LUS[nom]
    n = DESSIN.shape[0]; Y, X = np.mgrid[0:n, 0:n] / K; w = dedans(courbe(PARTIES[nom][0]), X, Y) & (DESSIN[..., 3] > .97)
    if nom == 'corps':
        for a in ('gauche', 'droit', 'pied_g', 'pied_d'): w &= flou(dedans(courbe(PARTIES[a][0]), X, Y).astype(float), 5) < .02
        for (x, y), a, b in OEILS + [((994, 975), 92, 62), ((1036, 1256), 118, 126)]: w &= np.hypot((X - x) / (a + 16), (Y - y) / (b + 16)) > 1
    if nom == 'meche': w &= ~dedans(courbe(CORPS), X, Y)
    w = w.astype(np.float32); C = DESSIN[..., :3] ** 2.2; c, tot = 0, 0
    for r, f in ((4, 1), (14, .02), (50, .0004), (160, .00001)): c = c + f * flou(C * w[..., None], r); tot = tot + f * flou(w, r)
    g = DESSIN[..., :3].mean(-1); g = np.where(w > 0, g, 0); gy, gx = np.gradient(g); ok = flou(w, 1.5) > .97; J = np.stack([gx * gx, gx * gy, gy * gy], -1) * ok[..., None]; j = 0
    for r, f in ((9, 1), (25, .02), (80, .0004)): j = j + f * flou(J, r)
    an = .5 * np.arctan2(2 * j[..., 1], j[..., 0] - j[..., 2]) + math.pi / 2
    c = c / np.maximum(tot, 1e-12)[..., None]; menthe = np.clip((c[..., 1:2] / np.maximum(c[..., 2:3], 1e-3) - .5) / .45, 0, 1) # 0 : corps, 1 : bout de la houppette
    m = c.mean(-1, keepdims=True); ombre = np.clip(m / (.42 + .18 * menthe), .3, 1.5) ** .9; c = np.clip((np.array(lin(BLEU)) * (1 - menthe) + np.array(lin(HOUPPE)) * menthe) * ombre, 0, 1)
    if nom == 'corps':
        for (x, y), a in JOUES: c = c + (np.array(lin(JOUE)) - c) * .85 * np.exp(-(((X - x) ** 2 + ((Y - y) * 1.25) ** 2) / (a * .8) ** 2))[..., None]
    LUS[nom] = c, np.stack([np.cos(an), np.sin(an)], -1); return LUS[nom]


PALE = np.array(lin(REFLET))
def au_point(G, p): i = np.clip((p * K).astype(int), 0, G.shape[0] - 1); return G[i[:, 1], i[:, 0]]


def tourner(P, pivot, a):
    """Tourne dans le plan du dessin, sens horaire."""
    o = monde(v2(*pivot)); x, z = P[..., 0] - o[0], P[..., 2] - o[1]; c, s = math.cos(a), math.sin(a); R = P.copy()
    R[..., 0], R[..., 2] = o[0] + c * x + s * z, o[1] - s * x + c * z; return R


def poser(P, partie, pose, t):
    """Déforme des points déjà placés selon la pose. t : instant de la boucle, de 0 à 1."""
    P = P.copy(); w = 2 * math.pi * t
    if partie == 'droit':
        a = {'repos': 0, 'rire': .16 * math.sin(w * 3), 'salut': -.18 + .36 * math.sin(w * 2), 'invite': 1.72 + .14 * max(0, math.sin(w * 2))}[pose]
        P = tourner(P, PIVOT['droit'], a)
        if pose == 'invite': P[..., 0] += .02; P[..., 2] -= .03; P[..., 1] -= .10
    if partie == 'gauche' and pose == 'rire': P = tourner(P, PIVOT['gauche'], .12 * math.sin(w * 3 + 1))
    b = {'repos': .008 * math.sin(w), 'invite': .008 * math.sin(w), 'salut': .012 * math.sin(w), 'rire': .022 * math.sin(w * 3)}[pose]; z = P[..., 2] + .95
    P[..., 0] *= 1 - b * .6; P[..., 2] = -.95 + z * (1 + b)
    P[..., 0] += (z / 1.9) ** 2 * {'repos': .02, 'invite': .02, 'salut': .03, 'rire': .035}[pose] * math.sin(w)
    k = np.clip((z - 1.25) / .6, 0, 1) ** 2; P[..., 0] += k * {'rire': .05}.get(pose, .03) * math.sin(w * {'rire': 3}.get(pose, 1) - 1)
    return P


# ---------- Blender ----------
def matiere(nom, coul=None, rug=.5, attribut=False, eclat=0, emission=0):
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rug; b.inputs['Specular IOR Level'].default_value = .3 if attribut else .08
    if attribut:
        a = m.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'teinte'; m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    elif coul: b.inputs['Base Color'].default_value = (*lin(coul), 1)
    if eclat: b.inputs['Coat Weight'].default_value = eclat; b.inputs['Coat Roughness'].default_value = .08
    if emission: b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = emission
    return m


def objet(nom, V, F, m, lisse=True, teinte=None):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); me.materials.append(m)
    if teinte is not None: a = me.attributes.new('teinte', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[teinte, np.ones(len(teinte))].astype(np.float32).ravel())
    if lisse: me.shade_smooth()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); return o


def fils(nom, P, r, m, teinte=None):
    """P : (fils, points, 3) ; r : rayon à chaque point."""
    n, k = P.shape[:2]; c = bpy.data.hair_curves.new(nom); c.add_curves([k] * n)
    c.attributes['position'].data.foreach_set('vector', P.astype(np.float32).ravel())
    a = c.attributes.get('radius') or c.attributes.new('radius', 'FLOAT', 'POINT'); a.data.foreach_set('value', np.broadcast_to(r, (n, k)).astype(np.float32).ravel())
    if teinte is not None:
        a = c.attributes.new('teinte', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.c_[teinte.reshape(-1, 3), np.ones(n * k)].astype(np.float32).ravel())
    c.materials.append(m); o = bpy.data.objects.new(nom, c); bpy.context.collection.objects.link(o)


def semer(v, n, bord=False):
    """Des racines réparties également sur la face visible ; bord : seulement près de la silhouette."""
    l, tot = [], 0
    for _ in range(60):
        if tot >= n: break
        p = rng.random((n * 6, 2)) * (v.mx - v.mn) + v.mn; p = p[v.lire(v.dist, p) > (1.5 if bord else 5)]; _, m = v.surface(p); f = np.maximum(-m[:, 1], .06)
        g = (rng.random(len(p)) < .06 / f) & (f < .4 if bord else True); l.append(p[g]); tot += g.sum()
    return np.concatenate(l)[:n]


def sens(v, p):
    """Sens général du poil, pour orienter l'axe lu sur le dessin."""
    if v.nom in SENS_PARTIE: return np.tile(SENS_PARTIE[v.nom], (len(p), 1)).astype(float)
    A = np.array([a for a, _ in SENS], float); B = np.array([b for _, b in SENS], float); B /= np.linalg.norm(B, axis=1, keepdims=True)
    w = 1 / (((p[:, None] - A[None]) ** 2).sum(-1) + 6000) ** 1.1; return (w[..., None] * B).sum(1) / w.sum(1, keepdims=True)


def coucher(v, p, d, long, pas):
    """Un poil part de son milieu et court des deux côtés : aucune raie là où le sens change."""
    a, b = [mener(v, p, k, long / 2, pas // 2 + 1) for k in (-d, d)]; return [np.concatenate([x[:, :0:-1], y], 1) for x, y in zip(a, b)]


def mener(v, p, d, long, pas):
    """Fait courir chaque poil sur la peau, dans l'axe du dessin : renvoie points du dessin, peau et normales."""
    _, A = lecture(v.nom); ds = long / (pas - 1); PP, Q, N = [], [], []; vif = np.ones(len(p), bool)
    for _ in range(pas):
        q, n = v.surface(p); PP.append(p); Q.append(q); N.append(n)
        a = au_point(A, p); a = a * np.where((a * d).sum(1) < 0, -1, 1)[:, None]; d = d * .45 + a * .55; d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-6)
        D = np.stack([d[:, 0], (d[:, 0] * n[:, 0] - d[:, 1] * n[:, 2]) / np.maximum(-n[:, 1], .05), -d[:, 1]], -1); D /= np.linalg.norm(D, axis=1, keepdims=True)
        w = p + np.stack([D[:, 0], -D[:, 2]], -1) * ds[:, None] * T / 2; vif &= v.lire(v.dist, w) > 5; p = np.where(vif[:, None], w, p)
    return np.stack(PP, 1), np.stack(Q, 1), np.stack(N, 1)


def pelage(v, pose, t, poils):
    """Trois couches, comme une vraie peluche : sous-poil dense, longues mèches peignées, duvet du contour."""
    C, A = lecture(v.nom); aire = v.m.sum() * v.pas ** 2 / (T / 2) ** 2; pas = 15; s = np.linspace(0, 1, pas)[None, :, None]; tete = lambda p: np.clip((640 - p[:, 1]) / 350, 0, 1) if v.nom == 'corps' else 0 * p[:, 0]
    # mèches guides : chaque poil suit la plus proche et s'en rapproche vers la pointe
    ng = max(60, int(aire * 1500 * v.dens)); g = semer(v, ng); dg = au_point(A, g); dg = dg * np.where((dg * sens(v, g)).sum(1) < 0, -1, 1)[:, None]; lg = .15 * v.long * (1 + .7 * tete(g)); pg, qg, _ = coucher(v, g, dg, lg, pas); arbre = cKDTree(g); ton_g = rng.normal(0, 1, ng)
    for nom, dens, long, haut, ray, clair, serre in (('sous-poil', 52000, .085, (.001, .007), .00125, 0, .25), ('mèches', 48000, .122, (.006, .0125), .00095, .10, .6), ('reflets', 6500, .15, (.011, .0145), .0008, .42, .7)):
        p = semer(v, int(aire * dens * v.dens * poils)); i = arbre.query(p)[1]; d = au_point(A, p); d = d * np.where((d * dg[i]).sum(1) < 0, -1, 1)[:, None]
        L = long * v.long * (.7 + .5 * rng.random(len(p))) * (1 + .7 * tete(p))
        if v.nom == 'corps':
            for (x, y), a, b in OEILS: e = np.hypot((p[:, 0] - x) / a, (p[:, 1] - y) / b); L *= np.clip((e - .8) / 1.6, .22, 1)
        pp, q, n = coucher(v, p, d, L, pas); m = pas // 2; e = abs(2 * s - 1) ** 1.5; bout = (qg[i][:, m:m + 1] - q[:, m:m + 1]); ecart = qg[i] - qg[i][:, m:m + 1] - q + q[:, m:m + 1]; q = q + (ecart * .8 + bout * .6) * serre * e
        h = haut[0] + (haut[1] - haut[0]) * rng.random((len(p), 1, 1)); P = q + n * h * np.sin(math.pi * (.06 + .90 * s)) ** .6 + rng.normal(0, .0005, (len(p), 1, 3)) * s
        c = C[tuple(np.clip((pp * K).astype(int), 0, C.shape[0] - 1)[..., k] for k in (1, 0))]; b = clair * rng.uniform(.5, 1.2, (len(p), 1, 1)) * np.sin(math.pi * s) ** .5
        c = c * (1 + .05 * ton_g[i][:, None, None] + rng.normal(0, .05, (len(p), 1, 1))) * GAIN; c = c + (PALE + c * .35 - c) * np.clip(b, 0, 1)
        fils(f'{nom} {v.nom}', poser(P, v.nom, pose, t), ray * np.sin(math.pi * np.linspace(.12, .97, pas)) ** .5, MAT['poil'], np.clip(c, 0, 1))
    # duvet : une brume de poils très fins, couchés, qui adoucit la silhouette
    p = semer(v, int(aire * 8000 * v.dens * poils), True); d = au_point(A, p); d = d * np.where((d * sens(v, p)).sum(1) < 0, -1, 1)[:, None]; q, n = v.surface(p); D = np.stack([d[:, 0], 0 * p[:, 0], -d[:, 1]], -1); D -= n * (D * n).sum(1, keepdims=True); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), .3)
    s = np.linspace(0, 1, 5)[None, :, None]; L = rng.uniform(.010, .022, (len(p), 1, 1)); P = q[:, None] + n[:, None] * (.004 + L * .6 * s) + D[:, None] * L * (s + .25 * s ** 2); c = au_point(C, p)[:, None] * GAIN; c = np.clip(c + (PALE - c) * .3 * s, 0, 1)
    fils('duvet ' + v.nom, poser(P, v.nom, pose, t), np.array([.0006, .0005, .0004, .0003, .0001]), MAT['poil'], c)


def sphere(c, r, inc=0):
    a, b = np.meshgrid(np.linspace(0, math.pi, 33), np.linspace(0, 2 * math.pi, 49)); V = np.stack([r[0] * np.sin(a) * np.cos(b), r[1] * np.cos(a), r[2] * np.sin(a) * np.sin(b)], -1).reshape(-1, 3)
    x, z = V[:, 0].copy(), V[:, 2].copy(); V[:, 0], V[:, 2] = x * math.cos(inc) + z * math.sin(inc), z * math.cos(inc) - x * math.sin(inc)
    return V + c, [(i * 33 + j, i * 33 + j + 1, (i + 1) * 33 + j + 1, (i + 1) * 33 + j) for i in range(48) for j in range(32)]


MINES = ('dodo', 'surprise', 'clin', 'pense')
def visage(corps, pose, t, mine=None):
    pos = lambda x, y, av=0: (lambda q, n: q[0] + n[0] * av)(*corps.surface(v2(x, y)[None])); P = lambda V: poser(np.asarray(V), 'corps', pose, t); e = T / 2
    ligne = lambda pts, r, m: fils('trait', P(np.array([pos(x, y, .020) for x, y in pts])[None]), np.array(r), m)
    for (x, y), a, b in OEILS:
        if pose == 'rire' or mine == 'dodo' or mine == 'clin' and x > 1000:
            u = np.linspace(-1, 1, 25); i = -.25; c = -.8 if mine == 'dodo' else 1; pts = [(x + 50 * k * math.cos(i) - c * (34 * k * k - 22) * math.sin(i), y + 50 * k * math.sin(i) + c * (34 * k * k - 22) * math.cos(i)) for k in u]; ligne(pts, .0085 * (1 - .45 * abs(u) ** 3), MAT['noir'])
        else:
            if mine == 'pense' and not TRAIT: x, y = x + 14, y - 20 # il regarde en l'air
            if mine == 'surprise': a, b, y = a * 1.16, b * 1.2, y - 8
            c = pos(x, y, .013); V, F = sphere(c, (a / e, .034, b / e), -.12); objet('oeil', P(V), F, MAT['oeil'])
            if TRAIT: # pupille bleu nuit et son reflet ; pensif, elle monte ; surpris, elle rétrécit
                k = .50 if mine == 'surprise' else .66; dx, dy = (9, -15) if mine == 'pense' else (0, 2)
                q = c + [dx / e, -.026, -dy / e]; V, F = sphere(q, (a / e * k, .016, b / e * k), -.12); objet('pupille', P(V), F, MAT['pupille'])
                V, F = sphere(q + [.0065, -.017, .0085], (.0072, .003, .0076)); objet('reflet', P(V), F, MAT['blanc']); continue
            V, F = sphere(c + [.008, -.038, .027], (.0112, .004, .0112)); objet('reflet', P(V), F, MAT['blanc'])
    u = np.linspace(0, 1, 40); A, B, C = v2(916, 969), v2(1002, 992), v2(1066, 927)
    if mine == 'pense': A, B, C = v2(962, 962), v2(1011, 964), v2(1052, 936) # petit sourire en coin
    B = B * 2 - (A + C) * .5; pts = np.array([(1 - k) ** 2 * A + 2 * k * (1 - k) * B + k * k * C for k in u])
    if pose == 'rire': # bouche ouverte, sous le sourire
        n, k = (C - A) / np.linalg.norm(C - A), v2(.545, .838); prof = 74 + 12 * math.sin(6 * math.pi * t); V, F = [], []
        for i, q in enumerate(pts):
            l = math.sqrt(max(0, 1 - (2 * u[i] - 1) ** 2))
            for j in range(12): s = j / 11; w = q + k * prof * l * s; V.append(pos(*w, .018 - .006 * math.sin(math.pi * s)))
            if i: F += [(12 * i + j, 12 * i + j + 1, 12 * i + j - 11, 12 * i + j - 12) for j in range(11)]
        objet('bouche', P(V), F, MAT['gorge']); o = (A + C) / 2 + k * (prof * .97) ; V, F = sphere(pos(*o, .010), (.027, .016, .022)); objet('langue', P(V), F, MAT['langue'])
    if mine in ('dodo', 'surprise'): # bouche ronde : un anneau noir, l'intérieur sombre
        a, b = (22, 25) if mine == 'dodo' else (32, 42); o = v2(998, 976 if mine == 'dodo' else 988); an = np.linspace(0, 2 * math.pi, 49)
        V = [pos(*o, .014)] + [pos(*(o + v2(a * math.cos(k), b * math.sin(k))), .018) for k in an[:-1]]; objet('bouche', P(V), [(0, 1 + i, 1 + (i + 1) % 48) for i in range(48)], MAT['gorge'])
        ligne([o + v2(a * math.cos(k), b * math.sin(k)) for k in an], [.0062] * 49, MAT['noir'])
    u = np.linspace(0, 1, 160); m = np.array([pos(*((1 - k) ** 2 * A + 2 * k * (1 - k) * B + k * k * C), .021) for k in u]); tg = np.gradient(m, axis=0); tg /= np.linalg.norm(tg, axis=1, keepdims=True); no = np.cross(tg, [0, 1, 0])
    for k in () if mine in ('dodo', 'surprise') else (0, math.pi): fils('bouche', P((m + (no * np.cos(u * 75 + k)[:, None] + np.array([0, 1, 0]) * np.sin(u * 75 + k)[:, None]) * .0044)[None]), .0048 * np.sin(math.pi * (.04 + .92 * u)) ** .12, MAT['noir']) # cordon torsadé
    # Le sourire du logo, brodé au passé plat : de gros fils côte à côte, tendus en travers de chaque forme et bombés au milieu
    ech, pas = 1.3, 5.8; R = np.array([[math.cos(-.12), -math.sin(-.12)], [math.sin(-.12), math.cos(-.12)]]); place = lambda q: v2(1040, 1290) + R @ ((q - v2(128, 134)) * ech); L = []
    def fil(a, z, couche): L.append([pos(*place(a + (z - a) * e), .019 + .004 * couche + .012 * math.sin(math.pi * e) ** .5 + rng.random() * .0008) for e in np.linspace(0, 1, 11)])
    rx, ry = LOGO['rayons']; A, B, C = [v2(*p) for p in LOGO['sourire']]; tr = LOGO['trait']
    for couche in (0, 1): # deux couches un peu croisées
        for o in LOGO['yeux']:
            n = round(2 * ry / pas)
            for k in range(n + couche):
                h = min(max((k + .5 - couche * .5) / n * 2 - 1, -.94), .94); x = rx * math.sqrt(1 - h * h); biais = (1.6 if k % 2 else -1.6) + rng.normal(0, .4); fil(v2(*o) + v2(-x, ry * h - biais), v2(*o) + v2(x, ry * h + biais), couche)
        n = round(np.linalg.norm(C - A) * 1.35 / pas * 1.25)
        for k in range(n + couche):
            u = min(max((k + .5 - couche * .5) / n, 0), 1); q = (1 - u) ** 2 * A + 2 * u * (1 - u) * B + u * u * C; d = (1 - u) * (B - A) + u * (C - B); d /= np.linalg.norm(d); no = v2(-d[1], d[0]) * tr * min(1, .55 + 5 * min(u, 1 - u)); b = d * ((1.6 if k % 2 else -1.6) + rng.normal(0, .4)); fil(q - no - b, q + no + b, couche)
    ton = np.repeat(np.array(lin((238, 241, 250))) * rng.uniform(.74, 1, (len(L), 1)), 11, 0)
    fils('logo', P(np.array(L)), .0052 * np.sin(math.pi * np.linspace(.12, .88, 11)) ** .35, MAT['fil'], ton)


def scene(taille, qualite):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = qualite; c.use_denoising = True; c.max_bounces = 5; c.use_adaptive_sampling = True
    s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = taille; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; bpy.context.scene.cycles_curves.shape = 'RIBBONS'
    k = bpy.data.cameras.new('c'); k.type = 'ORTHO'; k.ortho_scale = CADRE; o = bpy.data.objects.new('c', k); o.location = (0, -5, 0); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(o); s.camera = o
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.95, .96, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.05
    for nom, pos, e, t in [('clé', (-2.2, -3.2, 3.4), 92, 2.6), ('contre', (2.8, 1.6, 2.2), 60, 2), ('contre g', (-3, 1.4, .6), 34, 2)]:
        l = bpy.data.lights.new(nom, 'AREA'); l.energy = e; l.size = t; o = bpy.data.objects.new(nom, l); o.location = pos; bpy.context.collection.objects.link(o)
        import mathutils; o.rotation_euler = (mathutils.Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    global MAT
    MAT = {'poil': matiere('poil', rug=.55, attribut=True), 'peau': matiere('peau', rug=.9, attribut=True), 'oeil': matiere('oeil', TRAIT or (1, 1, 2), .3, emission=.25 if TRAIT else 0), 'noir': matiere('noir', TRAIT or (10, 9, 14), .7, emission=.25 if TRAIT else 0), 'pupille': matiere('pupille', (9, 14, 52), .3), 'blanc': matiere('blanc', (255, 255, 255), .4, emission=1),
           'fil': matiere('fil', rug=.55, attribut=True), 'gorge': matiere('gorge', (78, 20, 46), .7), 'langue': matiere('langue', (246, 116, 138), .45)}


VOL, GAIN = {}, .95
TRAIT = (244, 247, 255) if os.environ.get('TRAIT') == 'blanc' else None # essai, TRAIT=blanc : yeux et bouche blancs, pupille bleu nuit
def bob(pose='repos', t=0., taille=640, qualite=48, poils=1., parties=None):
    global rng
    mine, pose = (pose, 'repos') if pose in MINES else (None, pose)
    rng = np.random.default_rng(7); scene(taille, qualite) # mêmes poils à chaque image
    for nom in parties or PARTIES:
        v = VOL.get(nom) or VOL.setdefault(nom, Volume(nom)); V, F = v.peau(); objet('peau ' + nom, poser(V, nom, pose, t), F, MAT['peau'], teinte=np.clip(au_point(lecture(nom)[0], v.points) * .9, 0, 1)); pelage(v, pose, t, poils)
    if not parties or 'corps' in parties: visage(VOL['corps'], pose, t, mine)


def cadrer(x, y, cote):
    f = lambda v, d: .5 + ((v - d) / .9751 - .5) * 2 / CADRE
    s = bpy.context.scene.render; s.use_border = True; s.border_min_x, s.border_max_x = f(x - .01, .0126), f(x + cote + .01, .0126); s.border_min_y, s.border_max_y = 1 - f(y + cote + .01, -.0029), 1 - f(y - .01, -.0029)


def rendre(fichier): bpy.context.scene.render.filepath = os.path.abspath(fichier); bpy.ops.render.render(write_still=True)


COUCHES = {'entier': ('repos', None), 'corps': ('repos', [p for p in PARTIES if p != 'droit']), 'bras': ('repos', ['droit']), 'rire': ('rire', [p for p in PARTIES if p != 'droit']),
           **{m: (m, [p for p in PARTIES if p != 'droit']) for m in MINES}}
VISAGE = (.335, .30, .32) # le carré du visage, dans les repères de images.py : seul lui est calculé pour les mines
if __name__ == '__main__':
    a = sys.argv[1:] + [None] * 6
    if a[0] == 'couches':
        for nom, (pose, parties) in COUCHES.items():
            if a[4] and nom not in a[4].split(','): continue
            bob(pose, 0, int(a[2] or 1280), int(a[3] or 40), parties=parties)
            if nom in MINES or a[5]: cadrer(*VISAGE)
            rendre(f'{a[1]}/{nom}.png')
    else: bob(a[0] or 'repos', float(a[4] or 0), int(a[2] or 640), int(a[3] or 48)); rendre(a[1] or 'bob.png')
