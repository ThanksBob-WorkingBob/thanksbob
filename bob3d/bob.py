"""Bob en 3D : corps, pelage, visage et logo brodé, construits puis animés par ce programme dans Blender.

    pip install bpy pillow      # Blender 5, sans fenêtre
    python bob.py repos sortie.png [taille] [qualité] [instant 0..1]
    python bob.py couches dossier     # les quatre rendus dont images.py tire les images de l'app et du site

Poses : repos, invite, rire, salut. La teinte et le sens de chaque poil viennent du dessin (dessin.webp). Les repères sont ceux du dessin d'origine : un carré de 1932 points, y vers le bas.
"""
import math, os, sys
import bpy
import numpy as np
from PIL import Image, ImageFilter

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
           'droit': (BRAS_D, .9, -.30, 1.15, .8), 'pied_g': (PIED_G, 1, -.04, 1.1, .7), 'pied_d': (PIED_D, 1, -.04, 1.1, .7)}
# Sens du poil : point, direction
SENS = [((1450, 60), (-.8, -.6)), ((1545, 160), (-.5, -.9)), ((1540, 330), (.25, -1)), ((1380, 470), (.9, -.45)), ((1250, 330), (1, -.12)), ((1050, 330), (.95, -.3)), ((850, 420), (.85, -.5)),
        ((1150, 560), (.95, .1)), ((700, 560), (.72, -.7)), ((560, 740), (-.45, .9)), ((900, 640), (.55, .5)), ((1200, 680), (.6, .8)), ((450, 950), (-.4, .92)), ((800, 850), (-.12, 1)), ((1080, 850), (.25, .97)), ((1330, 900), (.5, .87)),
        ((300, 1300), (-.28, .96)), ((650, 1200), (-.15, 1)), ((960, 1300), (0, 1)), ((1300, 1200), (.2, 1)), ((1480, 1300), (.2, .98)), ((400, 1650), (.1, 1)), ((960, 1700), (0, 1)), ((1400, 1650), (0, 1))]
SENS_PARTIE = {'meche': (.35, -.94), 'gauche': (-.62, .78), 'droit': (.75, -.66), 'pied_g': (-.1, 1), 'pied_d': (.1, 1)}
OEILS = [((736, 957), 47, 53), ((1177, 842), 44, 49)]
JOUES = [((690, 1068), 88), ((1272, 922), 84)]
LOGO = [(72, 138, 50, math.pi, 0), (184, 138, 50, 0, 0), (128, 194, 50, math.pi / 2, 0), (128, 46, 34, math.pi / 2, 1)] # les quatre formes du logo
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
        P, ep, s.recul, s.dens, s.long = PARTIES[nom]; s.nom = nom; P = courbe(P)
        s.mn, s.mx = P.min(0) - 12, P.max(0) + 12; s.n = 300; s.pas = (s.mx - s.mn).max() / s.n
        gx, gy = [np.arange(int(k / s.pas) + 1) * s.pas for k in s.mx - s.mn]; X, Y = np.meshgrid(gx + s.mn[0], gy + s.mn[1])
        s.X, s.Y, s.m = X, Y, dedans(P, X, Y); u = np.zeros(X.shape); h2 = (s.pas / (T / 2)) ** 2
        for _ in range(14000):
            u[1:-1, 1:-1] = np.where(s.m[1:-1, 1:-1], .25 * (u[:-2, 1:-1] + u[2:, 1:-1] + u[1:-1, :-2] + u[1:-1, 2:] + 4 * h2), 0)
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
        id_ = -np.ones(s.X.shape, int); id_[s.m] = np.arange(s.m.sum()); k = s.m.sum(); p = np.stack([s.X[s.m], s.Y[s.m]], -1); w = monde(p); h = np.sqrt(np.maximum(s.u[s.m], 0)) * s.ep * .97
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
    for r, f in ((7, 1), (25, .02), (80, .0004)): j = j + f * flou(J, r)
    an = .5 * np.arctan2(2 * j[..., 1], j[..., 0] - j[..., 2]) + math.pi / 2
    LUS[nom] = c / np.maximum(tot, 1e-12)[..., None], np.stack([np.cos(an), np.sin(an)], -1); return LUS[nom]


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
    m = bpy.data.materials.new(nom); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rug; b.inputs['Specular IOR Level'].default_value = .3 if attribut else .12
    if attribut:
        a = m.node_tree.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'teinte'; m.node_tree.links.new(a.outputs['Color'], b.inputs['Base Color'])
    elif coul: b.inputs['Base Color'].default_value = (*lin(coul), 1)
    if eclat: b.inputs['Coat Weight'].default_value = eclat; b.inputs['Coat Roughness'].default_value = .08
    if emission: b.inputs['Emission Color'].default_value = (1, 1, 1, 1); b.inputs['Emission Strength'].default_value = emission
    return m


def objet(nom, V, F, m, lisse=True):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(v) for v in V], [], [tuple(int(i) for i in f) for f in F]); me.materials.append(m)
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


def pelage(v, pose, t, nombre):
    p = rng.random((nombre * 14, 2)) * (v.mx - v.mn) + v.mn; ok = v.lire(v.m.astype(float), p) > .999; p = p[ok]; q, n = v.surface(p)
    g = rng.random(len(p)) < np.minimum(1 / np.maximum(-n[:, 1], .12), 8) / 8; p, q, n = p[g][:nombre], q[g][:nombre], n[g][:nombre]
    if v.nom in SENS_PARTIE: d = np.tile(SENS_PARTIE[v.nom], (len(p), 1)).astype(float)
    else:
        A = np.array([a for a, _ in SENS], float); B = np.array([b for _, b in SENS], float); B /= np.linalg.norm(B, axis=1, keepdims=True)
        w = 1 / (((p[:, None] - A[None]) ** 2).sum(-1) + 6000) ** 1.1; d = (w[..., None] * B).sum(1) / w.sum(1, keepdims=True)
    C, A = lecture(v.nom); a = au_point(A, p); d /= np.linalg.norm(d, axis=1, keepdims=True); c = (a * d).sum(1); d = a * np.where(rng.random(len(p)) < 1 / (1 + np.exp(-c * 3.2)), 1, -1)[:, None] # près d'un changement de sens, les poils se croisent : pas de raie
    an = rng.normal(0, .13, len(p)); c, s = np.cos(an), np.sin(an); d = np.stack([d[:, 0] * c - d[:, 1] * s, d[:, 0] * s + d[:, 1] * c], -1)
    D = np.stack([d[:, 0], np.zeros(len(p)), -d[:, 1]], -1); D -= n * (D * n).sum(1, keepdims=True); D /= np.maximum(np.linalg.norm(D, axis=1, keepdims=True), .25)
    L = .046 * v.long * (.65 + .6 * rng.random(len(p)))[:, None]
    if v.nom == 'corps': # poils longs sur la houppette, courts autour des yeux et de la bouche
        L *= 1 + .35 * np.clip((620 - p[:, 1:]) / 350, 0, 1)
        for (x, y), a, b in OEILS: e = np.hypot((p[:, 0] - x) / a, (p[:, 1] - y) / b)[:, None]; L *= np.clip((e - .55) / 1.1, .3, 1)
    lev = .26 + .16 * rng.random((len(p), 1)); s = np.linspace(0, 1, 5)[None, :, None]
    P = q[:, None] + L[:, None] * (D[:, None] * s * .95 + n[:, None] * lev[:, None] * (s - .62 * s ** 2)) + rng.normal(0, .0011, (len(p), 5, 3)) * s
    # le bout du poil est plus clair que sa racine, et certains poils accrochent la lumière
    c = au_point(C, p)[:, None]; vif = rng.random((len(p), 1, 1)) ** 4; e = (.70 + .30 * s + .5 * vif * s) * GAIN; teinte = np.clip(c * e + (.07 + .30 * vif) * s, 0, 1)
    fils('pelage ' + v.nom, poser(P, v.nom, pose, t), np.array([.0013, .0013, .0011, .0008, .0002]) * (.8 + .25 * vif[:, 0]), MAT['poil'], teinte)


def sphere(c, r, inc=0):
    a, b = np.meshgrid(np.linspace(0, math.pi, 33), np.linspace(0, 2 * math.pi, 49)); V = np.stack([r[0] * np.sin(a) * np.cos(b), r[1] * np.cos(a), r[2] * np.sin(a) * np.sin(b)], -1).reshape(-1, 3)
    x, z = V[:, 0].copy(), V[:, 2].copy(); V[:, 0], V[:, 2] = x * math.cos(inc) + z * math.sin(inc), z * math.cos(inc) - x * math.sin(inc)
    return V + c, [(i * 33 + j, i * 33 + j + 1, (i + 1) * 33 + j + 1, (i + 1) * 33 + j) for i in range(48) for j in range(32)]


def visage(corps, pose, t):
    pos = lambda x, y, av=0: (lambda q, n: q[0] + n[0] * av)(*corps.surface(v2(x, y)[None])); P = lambda V: poser(np.asarray(V), 'corps', pose, t); e = T / 2
    ligne = lambda pts, r, m: fils('trait', P(np.array([pos(x, y, .020) for x, y in pts])[None]), np.array(r), m)
    for (x, y), a, b in OEILS:
        if pose == 'rire':
            u = np.linspace(-1, 1, 25); i = -.25; pts = [(x + 50 * k * math.cos(i) - (34 * k * k - 22) * math.sin(i), y + 50 * k * math.sin(i) + (34 * k * k - 22) * math.cos(i)) for k in u]; ligne(pts, .0085 * (1 - .45 * abs(u) ** 3), MAT['noir'])
        else:
            c = pos(x, y, .004); V, F = sphere(c, (a / e, .034, b / e), -.12); objet('oeil', P(V), F, MAT['oeil'])
            V, F = sphere(c + [.008, -.036, .027], (.0112, .004, .0112)); objet('reflet', P(V), F, MAT['blanc'])
    u = np.linspace(0, 1, 40); A, B, C = v2(916, 969), v2(1002, 992), v2(1066, 927); B = B * 2 - (A + C) * .5; pts = np.array([(1 - k) ** 2 * A + 2 * k * (1 - k) * B + k * k * C for k in u])
    if pose == 'rire': # bouche ouverte, sous le sourire
        n, k = (C - A) / np.linalg.norm(C - A), v2(.545, .838); prof = 74 + 12 * math.sin(6 * math.pi * t); V, F = [], []
        for i, q in enumerate(pts):
            l = math.sqrt(max(0, 1 - (2 * u[i] - 1) ** 2))
            for j in range(12): s = j / 11; w = q + k * prof * l * s; V.append(pos(*w, .018 - .006 * math.sin(math.pi * s)))
            if i: F += [(12 * i + j, 12 * i + j + 1, 12 * i + j - 11, 12 * i + j - 12) for j in range(11)]
        objet('bouche', P(V), F, MAT['gorge']); o = (A + C) / 2 + k * (prof * .97) ; V, F = sphere(pos(*o, .010), (.027, .016, .022)); objet('langue', P(V), F, MAT['langue'])
    ligne(pts, np.full(40, .0080), MAT['noir'])
    # Logo brodé : des points droits serrés, en travers de chaque forme, puis un point de contour
    ton = lambda n, k: np.repeat(np.array(lin((255, 243, 220))) * rng.uniform(.84, 1, (n, 1)), k, 0); ech, n = 1.02, 30; place = lambda x, y: v2(1036, 1262) + R @ (v2(x - 128, y - 128) * ech); R = np.array([[math.cos(.035), -math.sin(.035)], [math.sin(.035), math.cos(.035)]]); L, B = [], []
    for cx, cy, r, an, plein in LOGO: # an : direction du côté rond ; plein : cercle entier
        ax = v2(math.cos(an), math.sin(an)); tr = v2(-ax[1], ax[0])
        for h in np.linspace(-.98 if plein else .02, .98, int(n * (1.0 if plein else .72))):
            la = r * math.sqrt(1 - h * h); b = rng.normal(0, .9, 2); a, z = v2(cx, cy) + ax * r * h - tr * (la + b[0]), v2(cx, cy) + ax * r * h + tr * (la + b[1]); m = rng.uniform(.3, .7)
            L.append([pos(*place(*(a + (z - a) * k)), .024 + .016 * math.sin(math.pi * k) ** .6 - .004 * math.exp(-((k - m) / .06) ** 2) + rng.random() * .002) for k in np.linspace(0, 1, 11)])
        an_ = np.linspace(an - math.pi, an + math.pi, 60) if plein else np.linspace(an - math.pi / 2, an + math.pi / 2, 32); bord = [v2(cx, cy) + r * v2(math.cos(k), math.sin(k)) for k in an_]
        if not plein: bord += [bord[-1] + (bord[0] - bord[-1]) * k for k in np.linspace(0, 1, 20)[1:]]
        B += [[pos(*place(*(bord[i] + (bord[i + 1] - bord[i]) * k)), .026 + .007 * math.sin(math.pi * k)) for k in np.linspace(-.25, 1.25, 7)] for i in range(len(bord) - 1)]
    fils('logo', P(np.array(L)), np.full(11, .0031), MAT['fil'], ton(len(L), 11)); fils('logo bord', P(np.array(B)), np.full(7, .0024), MAT['fil'], ton(len(B), 7))


def scene(taille, qualite):
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles; c.samples = qualite; c.use_denoising = True; c.max_bounces = 5; c.use_adaptive_sampling = True
    s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = taille; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; bpy.context.scene.cycles_curves.shape = 'RIBBONS'
    k = bpy.data.cameras.new('c'); k.type = 'ORTHO'; k.ortho_scale = CADRE; o = bpy.data.objects.new('c', k); o.location = (0, -5, 0); o.rotation_euler = (math.pi / 2, 0, 0); bpy.context.collection.objects.link(o); s.camera = o
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.95, .96, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.05
    for nom, pos, e, t in [('clé', (-2.2, -3.2, 3.4), 120, 2.4), ('contre', (2.8, 1.6, 2.2), 90, 2), ('contre g', (-3, 1.4, .6), 60, 2)]:
        l = bpy.data.lights.new(nom, 'AREA'); l.energy = e; l.size = t; o = bpy.data.objects.new(nom, l); o.location = pos; bpy.context.collection.objects.link(o)
        import mathutils; o.rotation_euler = (mathutils.Vector((0, 0, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler()
    global MAT
    MAT = {'poil': matiere('poil', rug=.55, attribut=True), 'peau': matiere('peau', (128, 146, 245), .9), 'oeil': matiere('oeil', (2, 2, 3), .3, eclat=.12), 'noir': matiere('noir', (10, 9, 14), .7), 'blanc': matiere('blanc', (255, 255, 255), .4, emission=1),
           'fil': matiere('fil', rug=.55, attribut=True), 'gorge': matiere('gorge', (78, 20, 46), .7), 'langue': matiere('langue', (246, 116, 138), .45)}


VOL, GAIN = {}, 1.04
def bob(pose='repos', t=0., taille=640, qualite=48, poils=1., parties=None):
    global rng
    rng = np.random.default_rng(7); scene(taille, qualite) # mêmes poils à chaque image
    for nom in parties or PARTIES:
        v = VOL.get(nom) or VOL.setdefault(nom, Volume(nom)); V, F = v.peau(); objet('peau ' + nom, poser(V, nom, pose, t), F, MAT['peau'])
        aire = v.m.sum() * v.pas ** 2 / (T / 2) ** 2; pelage(v, pose, t, int(aire * 150000 * v.dens * poils))
    if not parties or 'corps' in parties: visage(VOL['corps'], pose, t)


def rendre(fichier): bpy.context.scene.render.filepath = os.path.abspath(fichier); bpy.ops.render.render(write_still=True)


COUCHES = {'entier': ('repos', None), 'corps': ('repos', [p for p in PARTIES if p != 'droit']), 'bras': ('repos', ['droit']), 'rire': ('rire', [p for p in PARTIES if p != 'droit'])}
if __name__ == '__main__':
    a = sys.argv[1:] + [None] * 5
    if a[0] == 'couches':
        for nom, (pose, parties) in COUCHES.items(): bob(pose, 0, int(a[2] or 1280), int(a[3] or 40), parties=parties); rendre(f'{a[1]}/{nom}.png')
    else: bob(a[0] or 'repos', float(a[4] or 0), int(a[2] or 640), int(a[3] or 48)); rendre(a[1] or 'bob.png')
