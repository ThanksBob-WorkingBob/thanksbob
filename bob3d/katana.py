"""Le katana de Bob guerrier, seul, qui tranche : l'animation de la ligne « ce que fait l'IA » de Working Bob.

    python katana.py dossier [scène.blend]     # les images une à une, puis docs/img/katana.webp (une bande, une image par case)

Mêmes teintes que guerrier.py. Le sabre tourne à plat, vu un peu d'en haut : il tient ainsi dans la hauteur d'une ligne de texte.
Les effets sont ceux de l'arrivée du guerrier sur le site : traînée bleue, éclat en croix, étincelles, lueur.
"""
import math, os, sys
import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image, ImageChops, ImageFilter

N, L, H, ECH = 40, 48, 24, 3                                  # images, puis taille d'une case en points, et sa densité
VIF, CLAIR, NUIT = (77, 104, 255), (150, 172, 255), (16, 21, 50)
lin = lambda c: tuple((x / 255 / 12.92 if x / 255 <= .04045 else ((x / 255 + .055) / 1.055) ** 2.4) for x in c)
D = sys.argv[1]; os.makedirs(D, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene


# ---------- Matières ----------
def metal(nom, coul, rug, met=1., lueur=0):
    m = bpy.data.materials.new(nom); b = m.node_tree.nodes['Principled BSDF'].inputs
    b['Base Color'].default_value = (*lin(coul), 1); b['Roughness'].default_value = rug; b['Metallic'].default_value = met
    if lueur: b['Emission Color'].default_value = (*lin(coul), 1); b['Emission Strength'].default_value = lueur
    return m


def lumineux(nom, force):
    """Lumière pure, dont la couleur et la transparence sont peintes sur chaque point (attribut « teinte »)."""
    m = bpy.data.materials.new(nom); t = m.node_tree; t.nodes.clear(); n = t.nodes.new
    a, e, v, x, s = n('ShaderNodeVertexColor'), n('ShaderNodeEmission'), n('ShaderNodeBsdfTransparent'), n('ShaderNodeMixShader'), n('ShaderNodeOutputMaterial'); a.layer_name = 'teinte'; e.inputs[1].default_value = force
    for p, q in ((a.outputs[0], e.inputs[0]), (a.outputs[1], x.inputs[0]), (v.outputs[0], x.inputs[1]), (e.outputs[0], x.inputs[2]), (x.outputs[0], s.inputs[0])): t.links.new(p, q)
    return m


ACIER, FIL, CUIR, TRESSE, GARDE = metal('acier', (150, 170, 244), .24, 1, .10), metal('fil', (128, 154, 255), .3, 0, 1.25), metal('cuir', (30, 38, 92), .5, 0), metal('tresse', VIF, .6, 0, .75), metal('garde', (88, 112, 235), .3, .6, .35)
FEU = lumineux('feu', 1.15)


# ---------- Formes ----------
def objet(nom, V, F, m, teintes=None, lisse=True):
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update()
    if teintes is not None:
        a = me.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.array(teintes, np.float32).ravel())
    o = bpy.data.objects.new(nom, me); me.materials.append(m); sc.collection.objects.link(o)
    if lisse: me.polygons.foreach_set('use_smooth', [True] * len(F))
    return o


def tube(P, r, nom, m, k=24):
    """Un tube le long de x ; r : (largeur, épaisseur) à chaque point."""
    a = np.linspace(0, 2 * math.pi, k, endpoint=False); n = len(P)
    V = [(p[0], p[1] + math.cos(t) * w, p[2] + math.sin(t) * h) for p, (w, h) in zip(P, r) for t in a]
    F = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(n - 1) for j in range(k)] + [tuple(range(k))[::-1], tuple(range((n - 1) * k, n * k))]
    return objet(nom, V, F, m)


# Le sabre est couché sur x : la poignée à gauche, la pointe à droite. Il tourne autour de l'origine.
A, G, P = -1.02, -.46, 1.10                                   # bout de la poignée, garde, pointe
fleche = lambda x: .085 * ((x - G) / (P - G)) ** 2 if x > G else 0   # la courbure du katana


def sabre():
    s = np.linspace(G, P, 60); V, F = [], []
    for x in s:
        u = (x - G) / (P - G); w = .092 * (1 - .16 * u) * min(1, ((1 - u) / .13 + .02) ** .62); c = fleche(x)
        V += [(x, c - w, 0), (x, c + .018, .030 * min(1, (1 - u) / .1 + .1)), (x, c + w * .8, 0), (x, c + .018, -.030)]
    for i in range(len(s) - 1): F += [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for j in range(4)]
    l = [objet('lame', V, F, ACIER, lisse=False)]
    l.append(tube([(x, fleche(x) - .092 * (1 - .16 * (x - G) / (P - G)) * min(1, ((P - x) / (P - G) / .13 + .02) ** .62), 0) for x in s], [(.020, .020)] * 60, 'tranchant', FIL, 10))
    l.append(tube([(x, 0, 0) for x in np.linspace(A, G, 20)], [(.075, .062)] * 20, 'poignée', CUIR))
    l.append(tube([(A - .03, 0, 0), (A - .01, 0, 0), (A + .05, 0, 0), (A + .06, 0, 0)], [(.06, .05), (.09, .075), (.09, .075), (.07, .06)], 'pommeau', GARDE))
    for i in range(5): x = A + .115 + i * .088; l.append(tube([(x - .020, 0, 0), (x + .020, 0, 0)], [(.090, .074)] * 2, 'tresse', TRESSE))
    l.append(tube([(G - .03, 0, 0), (G - .015, 0, 0), (G + .015, 0, 0), (G + .03, 0, 0)], [(.16, .13), (.185, .15), (.185, .15), (.16, .13)], 'garde', GARDE, 40))
    return l


# ---------- Le mouvement ----------
doux = lambda t: t * t * (3 - 2 * t) if 0 < t < 1 else float(t >= 1)
def angle(t):
    """Un tour complet par boucle : il s'arme, tranche d'un coup, puis se pose en dépassant un peu."""
    arme = -.42 * doux(t / .20) * (1 - doux((t - .20) / .10)); coup = 2 * math.pi * (1 - (1 - min(max((t - .20) / .42, 0), 1)) ** 3)
    pose = .16 * math.exp(-max(t - .52, 0) * 13) * math.sin(max(t - .52, 0) * 30) if t > .52 else 0
    return arme + coup + pose
PENTE = Matrix.Rotation(math.radians(-9), 4, 'Y')              # la pointe un peu plus haut que la poignée


def eventail(t):
    """La traînée : la place balayée juste avant, de plus en plus transparente."""
    a1 = angle(t); a0 = angle(max(t - .115, 0)); s = a1 - a0
    if s < .25: return
    s = min(s, 3.7); k, m = 64, 9; V, F, T = [], [], []
    for i in range(k + 1):
        u = i / k; a = a1 - s * (1 - u); f = u ** 1.25 * min(1, s / 1.1)
        for j in range(m):
            q = j / (m - 1); r = .34 + (P - .34) * q; v = q ** 5 * u ** 3; c = np.array(lin((58, 88, 255))) * (1 - v) + np.array(lin((206, 218, 255))) * v
            V.append((r * math.cos(a), r * math.sin(a), -.012)); T.append((*c, f * (.16 + .84 * q ** 1.3) * (1 if j < m - 1 else .25)))
    for i in range(k):
        for j in range(m - 1): F.append((i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))
    objet('trainée', V, F, FEU, T).matrix_world = PENTE


def croix(pos, taille, force):
    """L'éclat : quatre branches fines, face à la vue."""
    if force < .03: return
    V, F, T = [], [], []; R = CAM.matrix_world.to_3x3(); d, h, z = R @ Vector((1, 0, 0)), R @ Vector((0, 1, 0)), R @ Vector((0, 0, 1)); o = Vector(pos) + z * .5
    for a, l in ((0, 1.), (math.pi / 2, .62), (math.pi, 1.), (-math.pi / 2, .62)):
        n = len(V); u = d * math.cos(a) + h * math.sin(a); w = h * math.cos(a) - d * math.sin(a); e = .052 * taille
        V += [o, o + u * .1 * taille + w * e, o + u * l * taille, o + u * .1 * taille - w * e]; T += [(1, 1, 1, force), (.82, .88, 1, force), (.35, .5, 1, 0), (.82, .88, 1, force)]; F.append((n, n + 1, n + 2, n + 3))
    objet('éclat', V, F, FEU, T, False)


hasard = np.random.default_rng(7); GRAINS = [(hasard.uniform(.26, .44), hasard.uniform(-.5, .5), hasard.uniform(1.6, 3.2), hasard.uniform(.3, 1.3), hasard.uniform(.034, .055)) for _ in range(16)]
def etincelles(t):
    for ne, biais, v, mont, r in GRAINS:
        z = (t - ne) / .26
        if not 0 < z < 1: continue
        a = angle(ne) + math.pi / 2 + biais; b = angle(ne); f = (1 - z) ** 1.2; pos = lambda q: PENTE @ Vector((P * .9 * math.cos(b) + math.cos(a) * v * q * .3, P * .9 * math.sin(b) + math.sin(a) * v * q * .3, mont * q * .3 - .5 * q * q * .3))
        p, q = pos(z), pos(max(z - .16, 0)); u = p - q
        if u.length < 1e-4: continue
        w = u.cross(CAM.matrix_world.to_3x3() @ Vector((0, 0, 1))).normalized() * r; objet('étincelle', [q, p + w * .8, p + u.normalized() * r, p - w * .8], [(0, 1, 2, 3)], FEU, [(.1, .2, 1, 0), (.22, .36, 1, f), (.7, .8, 1, f), (.22, .36, 1, f)], False)


# ---------- Vue et lumière ----------
c = bpy.data.cameras.new('vue'); c.type = 'ORTHO'; c.ortho_scale = 2.62; CAM = bpy.data.objects.new('vue', c); sc.collection.objects.link(CAM); sc.camera = CAM
CAM.matrix_world = Matrix.Rotation(math.radians(64), 4, 'X') @ Matrix.Translation((0, 0, 8)); bpy.context.view_layer.update()
sc.world = bpy.data.worlds.new('monde'); f = sc.world.node_tree.nodes['Background'].inputs; f[0].default_value = (.55, .66, 1, 1); f[1].default_value = .8
for nom, pos, e, coul, t in (('clé', (-2, -4, 5), 420, (.92, .95, 1), 3), ('contre', (3, 3, 3), 380, (.42, .53, 1), 2), ('dessous', (0, -4, -2), 90, (.42, .53, 1), 3)):
    l = bpy.data.lights.new(nom, 'AREA'); l.energy, l.color, l.size = e, coul, t; o = bpy.data.objects.new(nom, l); o.location = pos; o.rotation_euler = (-Vector(pos)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
r = sc.render; r.engine = 'CYCLES'; sc.cycles.samples = 48; sc.cycles.use_denoising = False; r.film_transparent = True; r.resolution_x, r.resolution_y = L * 8, H * 8; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'; sc.cycles.transparent_max_bounces = 24

PIECES = sabre(); fixes = set(bpy.data.objects)
cases = []
for i in range(N):
    t = i / N; R = PENTE @ Matrix.Rotation(angle(t), 4, 'Z')
    for o in PIECES: o.matrix_world = R
    eventail(t); etincelles(t); pointe = lambda k=.98: R @ Vector((P * k, fleche(P * k), 0))
    croix(pointe(.86), .62, math.sin(math.pi * min(max((t - .50) / .22, 0), 1)) ** 1.5)                    # l'éclat quand il se pose
    w = (t - .74) / .22; 
    if 0 < w < 1: x = G + (P - G) * w; croix(R @ Vector((x, fleche(x) - .02, 0)), .30, math.sin(math.pi * w) * .9)   # puis un reflet court le long de la lame
    r.filepath = f'{D}/k{i:02d}.png'; bpy.ops.render.render(write_still=True)
    if i == 14 and len(sys.argv) > 2: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[2]))
    for o in [o for o in bpy.data.objects if o not in fixes]: bpy.data.objects.remove(o)

# ---------- La lueur, puis la bande ----------
bande = Image.new('RGBA', (L * ECH * N, H * ECH))
for i in range(N):
    im = Image.open(f'{D}/k{i:02d}.png').convert('RGBa'); a = np.asarray(im, np.float32) / 255
    vifs = np.clip(a[..., 2] - .42, 0, 1)[..., None] * a[..., 3:] * 1.5; halo = Image.fromarray((np.clip(vifs[..., 0], 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(13))
    h = np.asarray(halo, np.float32)[..., None] / 255 * .62; fond = np.concatenate([h * np.array([77, 108, 255]) / 255, h], -1)
    out = a + fond * (1 - a[..., 3:]); bande.paste(Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), 'RGBa').resize((L * ECH, H * ECH), Image.LANCZOS).convert('RGBA'), (i * L * ECH, 0))
S = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'img', 'katana.webp'); bande.save(S, quality=84, alpha_quality=88, method=6); print('katana.webp', bande.size, os.path.getsize(S) // 1024, 'ko')
