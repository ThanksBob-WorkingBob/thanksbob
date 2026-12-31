"""L'armure de Bob guerrier posée par terre, vide, et son katana planté dans le sol : le bas des mails.

    python armure_au_sol.py sortie.png [largeur] [qualité] [scène.blend]   # et sortie-objets.png, sans le sol : armure_fondre.py s'en sert

Mêmes matières que guerrier.py. Repère : z vers le haut, le sol à z = 0, la caméra devant (y négatif).
"""
import math, os, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, os.environ.get('BOB3D') or os.path.dirname(os.path.abspath(__file__)))
import guerrier as G
from bob import objet

a = sys.argv[1:] + [None] * 4; SORTIE, W, QUAL = a[0], int(a[1] or 1200), int(a[2] or 64); H = round(W * .56)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; G.matieres(); M = G.M; rng = np.random.default_rng(4)
PI2 = 2 * math.pi
rot = lambda V, ang, axe='Z': np.asarray(V) @ np.array(Matrix.Rotation(ang, 3, axe)).T


# ---------- Formes ----------
def tuyau(P, r, nom, m, ferme=False, k=14):
    """Un fil épais le long de points quelconques."""
    P = np.asarray(P, float); n = len(P); r = np.broadcast_to(r, n)
    t = np.roll(P, -1, 0) - np.roll(P, 1, 0) if ferme else np.gradient(P, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
    h = np.where(np.abs(t[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]) if ferme or abs(t[:, 2]).max() < .9 else np.array([[0, 1., 0]]); b = np.cross(t, h); b /= np.linalg.norm(b, axis=1, keepdims=True); c = np.cross(b, t)
    an = np.linspace(0, PI2, k, endpoint=False); V = np.concatenate([P[i] + r[i] * (np.cos(an)[:, None] * b[i] + np.sin(an)[:, None] * c[i]) for i in range(n)])
    F = [(i * k + j, i * k + (j + 1) % k, (i + 1) % n * k + (j + 1) % k, (i + 1) % n * k + j) for i in range(n if ferme else n - 1) for j in range(k)]
    if not ferme: F += [tuple(range(k))[::-1], tuple(range((n - 1) * k, n * k))]
    return objet(nom, V, F, m)


def nappe(V, nu, nv, nom, m, ep, tour=True, biseau=0):
    """Une surface en grille (nv rangées de nu points), épaissie."""
    F = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu if tour else nu - 1)]
    o = objet(nom, V, F, m); s = o.modifiers.new('e', 'SOLIDIFY'); s.thickness = ep; s.offset = 0
    if biseau: b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = 3; b.angle_limit = 1.
    return o


def bloc(contour, ep, biseau, nom, m, pose):
    """Un contour plat (x, z), épaissi vers nous et biseauté ; pose : place chaque point dans la scène."""
    n = len(contour); V = np.array([(x, y, z) for y in (0, -ep) for x, z in contour]); F = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = objet(nom, V, F, m, lisse=False); b = o.modifiers.new('b', 'BEVEL'); b.width = biseau; b.segments = 4; b.angle_limit = .6; o.matrix_world = pose; return o


# ---------- Le plastron ----------
def plastron(cx, cy, ang):
    """Trois rangs de lames lacées, en rond, comme si Bob venait d'en sortir."""
    nu, nb = 1080, 36; an = np.linspace(0, PI2, nu, endpoint=False); pl = lambda V: rot(V, ang) + [cx, cy, 0]
    rx = lambda z: .80 - .10 * (1 - z / .98) ** 2 - .12 * (z / .98) ** 2.2   # bombé au milieu, plus étroit en haut
    def pt(an, z, e): r = rx(z) + e; return np.stack([r * np.cos(an), r * .78 * np.sin(an), np.broadcast_to(z, np.shape(an))], -1)
    lame = lambda an: .016 * np.sqrt(np.clip(1 - (2 * (an / PI2 * nb % 1) - 1) ** 2, 0, 1))
    creux = lambda an: .045 * np.cos(2 * an)                              # l'encolure descend un peu devant et derrière
    for i, (z0, z1) in enumerate(((.98, .64), (.68, .335), (.375, .03))):
        zz = np.linspace(z0, z1, 24); e = lambda t: .034 - .014 * i + .022 * t
        haut = lambda z: z + (creux(an) * (z - z1) / (z0 - z1) if i == 0 else 0)
        nappe(pl(np.concatenate([pt(an, haut(z), e(t) + lame(an)) for t, z in zip(np.linspace(0, 1, 24), zz)])), nu, 24, f'rang {i}', M['lame'], .022)
        if i == 0: tuyau(pl(pt(an[::4], haut(z0)[::4], e(0) + .012)), .0150, 'liseré', M['vif'], True)
        tuyau(pl(pt(an[::4], z1 + .012, e(1) + .022)), .0125, 'liseré', M['vif'], True)
        if i:                                                             # les croisillons tiennent chaque rang à celui du dessus
            for c in (np.arange(nb) + .5) / nb * PI2:
                for s in (-1, 1): u = np.linspace(-1, 1, 8); tuyau(pl(pt(c + s * u * .040, z0 - .100 + u * .036, e(.3) + .030)), .0115, 'lacet', M['tresse'], k=8)
    # l'étoile, forgée et allumée, sur le devant
    k = np.linspace(0, PI2, 128, endpoint=False); f = lambda v: np.sign(v) * abs(v) ** 2.8; et = lambda s: [(.150 * s * x, .185 * s * z) for x, z in zip(f(np.cos(k)), f(np.sin(k)))]
    y = -(rx(.62) * .78 + .052); P = Matrix.Translation((cx, cy, 0)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Translation((0, y, .62)) @ Matrix.Rotation(math.radians(-3), 4, 'X')
    bloc(et(1.32), .035, .008, 'monture', M['noir'], P); bloc(et(1), .060, .014, 'étoile', M['etoile'], P @ Matrix.Translation((0, -.012, 0)))


# ---------- Le bandeau, tombé devant ----------
def bandeau(cx, cy, ang):
    nu = 240; an = np.linspace(0, PI2, nu, endpoint=False); pl = lambda V: rot(V, ang) + [cx, cy, 0]; r = lambda t: 1 + .035 * np.sin(3 * t + 1)
    V = np.concatenate([np.stack([.40 * r(an) * np.cos(an) * (1 - .05 * t), .27 * r(an) * np.sin(an) * (1 - .05 * t), .012 + t * (.150 + .012 * np.sin(2 * an))], -1) for t in np.linspace(0, 1, 10)]); nappe(pl(V), nu, 10, 'bandeau', M['tissu'], .016)
    for dep, d, lg, ph in ((( .36, .10), (.96, .27), .74, 0), ((.36, .06), (.99, -.12), .62, 1.5)):   # les pans, étalés au sol
        u = np.linspace(0, 1, 80); d = np.array(d) / np.hypot(*d); nn = np.array([-d[1], d[0]]); w = np.array(dep) + d * (u * lg)[:, None] + nn * (.045 * np.sin(u * 6.5 + ph) * u ** .6)[:, None]
        V = np.concatenate([np.c_[w + nn * (j * (.040 + .030 * u))[:, None] + d * (np.where(u > .9, (u - .9) / .1, 0) * -.055 * (1 - abs(j)))[:, None], .070 * (1 - u) ** 3 + .016 + .024 * np.clip(np.sin(u * 13 + ph), 0, 1) * (1 + .3 * j)] for j in np.linspace(-1, 1, 9)]); nappe(pl(V), 80, 9, 'pan', M['tissu'], .010, tour=False)
    P = Matrix.Translation((cx, cy, 0)) @ Matrix.Rotation(ang, 4, 'Z') @ Matrix.Translation((0, -.262, .094)) @ Matrix.Rotation(math.radians(-6), 4, 'X')
    bloc([(-.20, -.055), (-.175, -.085), (.175, -.085), (.20, -.055), (.20, .055), (.175, .085), (-.175, .085), (-.20, .055)], .034, .009, 'plaque du front', M['acier'], P); T = lambda q: [tuple(P @ Vector((x, -.040, z))) for x, z in q]
    tuyau(T([(-.075 + .055 * min(s, 2 - s), .040 - .040 * s) for s in np.linspace(0, 2, 31)]), .0098, 'invite', M['trait'], k=10); tuyau(T([(.012 + .075 * s, -.040) for s in np.linspace(0, 1, 8)]), .0098, 'invite', M['trait'], k=10)
    for x in (-.168, .168):
        for z in (-.055, .055): bpy.ops.mesh.primitive_uv_sphere_add(radius=.0105, location=P @ Vector((x, -.036, z))); o = bpy.context.object; o.data.materials.append(M['clair']); o.data.shade_smooth()


def brassard(P):
    """Un brassard vide : un anneau d'acier entre deux liserés."""
    an = np.linspace(0, PI2, 160, endpoint=False); pt = lambda z, r: np.array([tuple(P @ Vector((r * math.cos(t), r * .86 * math.sin(t), z))) for t in an])
    nappe(np.concatenate([pt(z, .150 + .020 * z / .2) for z in np.linspace(0, .20, 12)]), 160, 12, 'brassard', M['acier'], .018)
    for z in (.006, .194): tuyau(pt(z, .160 + .020 * z / .2), .0095, 'liseré', M['vif'], True)
    tuyau(pt(.10, .170), .015, 'lien', M['cuir'], True)


# ---------- Le katana ----------
def katana(cx, cy, pench, tour):
    """Planté : la pointe est sous le sol, la lame se courbe un peu, la poignée est en haut."""
    R = Matrix.Translation((cx, cy, 0)) @ Matrix.Rotation(tour, 4, 'Z') @ Matrix.Rotation(pench, 4, 'Y'); G0, B0 = 1.12, -.16; put = lambda V: np.array([tuple(R @ Vector(v)) for v in V])
    fl = lambda z: .075 * ((G0 - z) / (G0 - B0)) ** 2; n = 90; V = []; tr = []
    for z in np.linspace(G0, B0, n):
        w = .054 * (1 - .12 * (G0 - z) / (G0 - B0)); c = fl(z); V += [(c - w, 0, z), (c - w * .15, -.0165, z), (c + w * .92, -.0125, z), (c + w, 0, z), (c + w * .92, .0125, z), (c - w * .15, .0165, z)]; tr.append((c - w, 0, z))
    F = [(i * 6 + j, i * 6 + (j + 1) % 6, (i + 1) * 6 + (j + 1) % 6, (i + 1) * 6 + j) for i in range(n - 1) for j in range(6)]
    objet('lame', put(V), F, LAME, lisse=False); tuyau(put(tr), .0042, 'tranchant', M['trait'], k=8)
    an = np.linspace(0, PI2, 48, endpoint=False)
    def tour_(prof, nom, m): V = np.concatenate([np.c_[rx * np.cos(an), ry * np.sin(an), np.full(48, z)] for z, rx, ry in prof]); k = len(prof); objet(nom, put(V), [(i * 48 + j, i * 48 + (j + 1) % 48, (i + 1) * 48 + (j + 1) % 48, (i + 1) * 48 + j) for i in range(k - 1) for j in range(48)] + [tuple(range(48))[::-1], tuple(range((k - 1) * 48, k * 48))], m)
    tour_([(1.085, .062, .034), (1.13, .064, .036)], 'collier', M['vif']); tour_([(1.13, .140, .112), (1.137, .152, .122), (1.158, .152, .122), (1.165, .140, .112)], 'garde', GARDE)
    tour_([(1.165, .052, .042), (1.40, .047, .038), (1.66, .052, .042)], 'poignée', M['cuir']); tour_([(1.645, .055, .045), (1.655, .062, .051), (1.70, .062, .051), (1.715, .050, .040)], 'pommeau', M['acier'])
    for s in (1, -1): u = np.linspace(0, 1, 260); t = s * u * PI2 * 4; tuyau(put(np.c_[.0535 * np.cos(t), .0445 * np.sin(t), 1.185 + .445 * u]), .0115, 'tresse', M['tresse'], k=10)


LAME = G.acier('lame du katana', (168, 186, 250), .20); GARDE = G.acier('garde', (74, 92, 190), .30)
TERRE = G.acier('terre', (46, 60, 130), .7, 0); SOL = G.acier('sol', (15, 21, 50), .72, 0); n = SOL.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Specular IOR Level'].default_value = .12
no, bp = n.nodes.new('ShaderNodeTexNoise'), n.nodes.new('ShaderNodeBump'); no.inputs['Scale'].default_value = 7; no.inputs['Detail'].default_value = 9; bp.inputs['Strength'].default_value = .22; bp.inputs['Distance'].default_value = .05; n.links.new(no.outputs[0], bp.inputs['Height']); n.links.new(bp.outputs[0], b.inputs['Normal'])
PLAN = objet('sol', [(-9, -5, 0), (9, -5, 0), (9, 9, 0), (-9, 9, 0)], [(0, 1, 2, 3)], SOL)

plastron(-.42, .22, math.radians(9)); bandeau(.34, -.72, math.radians(5)); KX, KY = .98, .16; katana(KX, KY, math.radians(11), math.radians(-18))
brassard(Matrix.Translation((-1.36, -.30, .148)) @ Matrix.Rotation(math.radians(38), 4, 'Z') @ Matrix.Rotation(math.radians(90), 4, 'X')); brassard(Matrix.Translation((-1.00, -.74, .010)))
# La terre fendue autour de la lame
for i in range(34):
    t = rng.uniform(0, PI2); d = .05 + .15 * rng.random() ** 1.6; s = .034 * (1.25 - d / .22) * rng.uniform(.6, 1.3); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=s, location=(KX + d * math.cos(t), KY + d * math.sin(t) * .8, s * .25), rotation=rng.uniform(0, 6, 3)); o = bpy.context.object; o.scale = (1.25, 1, .7); o.data.materials.append(TERRE)

# ---------- Vue et lumière ----------
c = bpy.data.cameras.new('vue'); c.lens = 66; cam = bpy.data.objects.new('vue', c); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (-.20, -7.8, 2.55); cam.rotation_euler = (Vector((-.06, 0, .66)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.world = bpy.data.worlds.new('monde'); sc.world.use_nodes = True; f = sc.world.node_tree.nodes['Background'].inputs; f[0].default_value = (.45, .56, 1, 1); f[1].default_value = .22
for nom, pos, e, coul, t, but in (('clé', (-3, -4, 4.2), 420, (.90, .93, 1), 2.4, (0, 0, .4)), ('contre', (2.6, 3.0, 2.4), 300, (.30, .42, 1), 2, (0, 0, .5)), ('contre g', (-3.2, 2.6, 1.8), 260, (.30, .42, 1), 2, (-.4, 0, .5)), ('lame', (2.6, -2.6, 2.4), 110, (.70, .80, 1), .8, (1.05, 0, .8))):
    l = bpy.data.lights.new(nom, 'AREA'); l.energy, l.color, l.size = e, coul, t; o = bpy.data.objects.new(nom, l); o.location = pos; o.rotation_euler = (Vector(but) - o.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = QUAL; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 6; r.resolution_x, r.resolution_y = W, H; r.film_transparent = True; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'; r.filepath = os.path.abspath(SORTIE)
if a[3]: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a[3]), compress=True)
bpy.ops.render.render(write_still=True)
PLAN.is_holdout = True; sc.cycles.samples = 16; r.filepath = os.path.abspath(SORTIE).replace('.png', '-objets.png'); bpy.ops.render.render(write_still=True)
