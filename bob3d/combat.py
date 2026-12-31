"""Bob guerrier au combat, pour Working Bob : quand personne ne touche à l'application, il dégaine son katana et tranche du code.
Le code arrive par la droite et tout le décor défile vers la gauche : Bob lévite sans changer de place, et semble avancer (demande du propriétaire).

    python combat.py dossier [images] [scène.blend]     # images : « 0-357 », « 12,40 »… ; toutes par défaut. La scène gardée est la dernière image
    python combat.py dossier film                       # les images déjà rendues deviennent docs/img/combat.webm (il faut ffmpeg)

Le corps, le pelage et l'armure sont ceux de guerrier.py : ils sont construits une fois, puis chaque point est déplacé à chaque image.
Les effets sont ceux de l'arrivée du guerrier sur le site (guerrier.js, dépôt thanksbob-site) : lumière et rayons derrière lui, anneaux de choc, traînée bleue, étincelles, braises, éclat en croix.
D'abord DEBUT images où il dégaine depuis sa pose de repos (jouées à l'envers, il rengaine), puis NOMBRE séquences de BOUCLE images, qui se suivent et tournent en rond sans raccord. IPS images par seconde.
Repères : ceux de Blender, x vers la droite, z vers le haut, y vers le fond. Bob tient entre -1 et 1.
"""
import math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

IPS, DEBUT, BOUCLE = 24, 22, 84                                # à recopier dans docs/js/bob.js (COMBAT)
NOMBRE, SUITE, FIN = 4, 8, 9                                   # combien de séquences dans la boucle ; images répétées pour le relais ; images où il rengaine
L, H = 640, 488                                                # la taille du film
E, DX, DY = .9751, .0126, -.0029                               # comme images.py : la place du dessin dans l'image de l'app
X0, X1, Y0 = -.42, 1.74, -.50                                  # le cadre, dans les repères u de docs/js/bob.js ; sa hauteur suit H / L
monde_x, monde_z = lambda u: ((u - DX) / E - .5) * 2, lambda v: -((v - DY) / E - .5) * 2
D = sys.argv[1]; os.makedirs(D, exist_ok=True)


def film():
    """La lueur, puis le film : les couleurs en haut, la transparence en bas."""
    R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'docs', 'img', 'combat.webm'); n = DEBUT + BOUCLE * NOMBRE
    rang = [round((DEBUT - 1) * (1 - (k + 1) / FIN)) for k in range(FIN)]; ordre = [*range(n), *range(DEBUT, DEBUT + SUITE), *rang, 0, 0, 0] # il rengaine : le début à l'envers, plus vite ; la dernière image tient un instant
    cle = ','.join(str((k + .001) / IPS) for k in (DEBUT + 3, n + SUITE))
    p = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{L}x{H * 2}', '-r', str(IPS), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
                          '-c:v', 'libvpx-vp9', '-crf', os.environ.get('CRF') or '30', '-b:v', '0', '-row-mt', '1', '-cpu-used', '2', '-auto-alt-ref', '1', '-g', '96', '-force_key_frames', cle, '-an', R], stdin=subprocess.PIPE)
    faites = {}
    def faire(i):
        a = np.asarray(Image.open(f'{D}/c{i:03d}.png').convert('RGBa'), np.float32) / 255
        def halo(vif): w = Image.fromarray((np.clip(vif, 0, 1) * 255).astype(np.uint8)); return sum(np.asarray(w.filter(ImageFilter.GaussianBlur(r * a.shape[1] / 640)), np.float32) / 255 * f for r, f in ((4, .30), (13, .34)))[..., None] * min(1, i / 6) # la première image est celle du repos : aucun saut quand elle prend la place
        o = a
        for h, teinte in ((halo(np.clip(a[..., 2] - .62, 0, 1) * 1.7), (77, 108, 255)), (halo(np.clip(a[..., 0] - a[..., 2] - .30, 0, 1) * 1.7), (255, 112, 86))): o = o + np.concatenate([h * np.array(teinte) / 255, h], -1) * (1 - o[..., 3:]) # bleu pour Bob et son sabre, corail pour les ennemis
        o = np.asarray(Image.fromarray((np.clip(o, 0, 1) * 255).round().astype(np.uint8), 'RGBa').resize((L, H), Image.LANCZOS))
        return np.concatenate([o[..., :3], np.repeat(o[..., 3:], 3, -1)]).tobytes()
    for i in ordre:
        if i < DEBUT + SUITE: f = faites.get(i) or faites.setdefault(i, faire(i))
        else: f = faire(i)
        p.stdin.write(f)
    p.stdin.close(); assert p.wait() == 0; print('combat.webm', len(ordre), 'images', os.path.getsize(R) // 1024, 'ko')


if len(sys.argv) > 2 and sys.argv[2] == 'film': film(); sys.exit()

import bpy, bmesh
from mathutils import Matrix, Vector
import bob as B
import guerrier as G
from bob import lin, monde, v2

VIF, CLAIR = G.VIF, G.CLAIR


# ---------- Le temps ----------
douce = lambda t: 0. if t <= 0 else 1. if t >= 1 else t * t * (3 - 2 * t)
FORMES = {'s': douce, 'v': lambda t: 1 - (1 - min(max(t, 0), 1)) ** 3, 'a': lambda t: min(max(t, 0), 1) ** 2.2, 'l': lambda t: min(max(t, 0), 1)} # doux, vif au départ, qui accélère, régulier
def piste(*cles):
    """(image, valeur, forme de l'élan vers cette valeur)."""
    def lire(t):
        if t <= cles[0][0]: return np.array(cles[0][1], float)
        for (a, x, *_), (b, y, *f) in zip(cles, cles[1:]):
            if t <= b: return np.array(x, float) + (np.array(y, float) - np.array(x, float)) * FORMES[f[0] if f else 's']((t - a) / (b - a))
        return np.array(cles[-1][1], float)
    return lire

# Le sabre au repos, dans le dos : la prise au milieu de la poignée, la lame vers le bas à droite.
_a, _d = v2(262, 176), v2(.675, .738) / np.hypot(.675, .738)
PRISE = monde(_a + _d * 190); INCL = math.atan2(-_d[1], _d[0]); LAME = 1.12
O = DEBUT                                                      # début de la boucle
GARDE_ = (-.80, -.14)
# La main (x, z), l'angle de la lame en degrés, puis le corps : s'écraser, pencher, décaler, sauter, houppette, bras droit.
MAIN = piste((0, (-.648, -.439)), (3, (-.70, -.36)), (8, (-.70, .66)), (10, (-.68, .60)), (12, (-.80, .72), 'v'), (15, (-.66, .16), 'v'), (O, GARDE_), (O + 6, (-.80, -.10)), (O + 10, (-.56, .12)), (O + 13, (.10, -.16), 'v'), (O + 19, (.12, -.20)), (O + 24, (.06, -.34)), (O + 29, (-.46, .12), 'v'), (O + 36, (-.50, .08)), (O + 42, (-.42, -.10)), (O + 48, (.05, -.16)), (O + 55, (.18, -.22), 'v'), (O + 68, (.20, -.24)), (O + 77, (-.60, -.06)), (O + BOUCLE, GARDE_))
R0 = math.degrees(INCL)
ANGLE = piste((0, R0), (11, R0), (12, R0 + 6, 'l'), (15, 124, 'v'), (18, 108), (O, 100), (O + 6, 104), (O + 10, 142), (O + 13, -20, 'v'), (O + 19, -28), (O + 24, -54), (O + 29, 156, 'v'), (O + 36, 164), (O + 42, 190), (O + 55, -726, 'l'), (O + 57, -744, 'v'), (O + 68, -738), (O + 79, -612), (O + BOUCLE, -620))
ECRASE = piste((0, 0), (4, .02), (9, -.11), (12, .07, 'v'), (15, .03), (O, 0), (O + 10, -.08), (O + 12, .06, 'v'), (O + 18, 0), (O + 24, -.09), (O + 27, .07, 'v'), (O + 33, 0), (O + 42, -.17), (O + 45, .09, 'v'), (O + 53, .04), (O + 57, -.10, 'v'), (O + 62, .03), (O + 68, 0), (O + BOUCLE, 0))
PENCHE = piste((0, 0), (9, -.07), (13, .05, 'v'), (O, .05), (O + 10, -.07), (O + 13, .15, 'v'), (O + 19, .12), (O + 24, .14), (O + 29, -.07, 'v'), (O + 36, -.02), (O + 42, -.05), (O + 47, .05), (O + 55, .15, 'v'), (O + 68, .12), (O + BOUCLE, .05))
DECALE = piste((0, 0), (O + 10, -.03), (O + 13, .07, 'v'), (O + 24, .06), (O + 29, -.03, 'v'), (O + 42, -.03), (O + 55, .05, 'v'), (O + 68, .04), (O + BOUCLE, 0))
ELAN = piste((0, 0), (O + 10, 0), (O + 12, .05), (O + 20, 0), (O + 24, -.03), (O + 28, .08, 'v'), (O + 36, 0), (O + 42, -.09), (O + 47, .16), (O + 53, .14), (O + 57, -.02), (O + 66, .01), (O + BOUCLE, 0))
SAUT = lambda t: .15 * douce((t - 9) / 12) * (1 + .22 * math.sin(4 * math.pi * (t - O) / BOUCLE)) + float(ELAN(t)) # il lévite : jamais de pied au sol
HOUPPE = piste((0, 0), (9, .08), (13, -.14, 'v'), (O, -.08), (O + 10, .04), (O + 14, -.22, 'v'), (O + 22, -.06), (O + 28, .10, 'v'), (O + 36, -.10), (O + 42, -.02), (O + 48, -.20), (O + 56, -.26), (O + 64, -.04), (O + 72, -.10), (O + BOUCLE, -.08))
BRAS = piste((0, 0), (9, .25), (13, -.35, 'v'), (O, -.10), (O + 10, .30), (O + 13, -.45, 'v'), (O + 24, -.10), (O + 28, .45, 'v'), (O + 42, .55), (O + 47, -.50), (O + 56, .30), (O + 68, 0), (O + BOUCLE, -.10))
def lame(t):
    """Où est la lame : la main, puis la direction (angle)."""
    m = MAIN(t) + [0, SAUT(t)]; return m, math.radians(float(ANGLE(t)))

# Le code qui attaque, toujours par la droite : texte, image du coup, où il est tranché, taille, angle de la coupe.
VITE = 2.7                                                     # la vitesse du décor, vers la gauche, par seconde
CODE = [('</>', O + 11.2, (1.30, .50), .46, -58), ('bug', O + 24.8, (1.34, .06), .46, 62), ('{ }', O + 44.3, (1.36, .88), .46, -60), ('404', O + 49.4, (1.42, .30), .42, -75), ('null', O + 54.5, (1.40, -.24), .42, -62)]
CHOCS = [(11.6, 1.0, (-.50, .52)), *[(c, f, p) for (_, c, p, *_), f in zip(CODE, (1.2, 1.2, 1., 1., 2.4))]] # image, force, place
hasard = lambda n: (lambda x: x - math.floor(x))(math.sin(n * 127.1 + 11.7) * 43758.5453) # le même que sur le site
CHARGE, DECHARGE = O + 35, O + 43                               # l'énergie rentre dans l'étoile, puis part
VAGUES = []                                                    # les lames de lumière : image du départ, hauteur, inclinaison, taille

# Les autres séquences. Chacune commence et finit dans la même garde, sans vitesse, avec le même dernier grand coup : elles se suivent sans raccord.
def suite(main, angle, ecrase, penche, elan, houppe, bras, code, chocs=(), charge=(O + 40, O + 50), vagues=()):
    m = lambda l, a, b=None: piste((O, a), *[(O + k[0], *k[1:]) for k in l], (O + BOUCLE, a if b is None else b))
    return dict(MAIN=m(main, GARDE_), ANGLE=m(angle, 100, 100 + 360 * round((angle[-1][1] - 100) / 360)), ECRASE=m(ecrase, 0), PENCHE=m(penche, .05), DECALE=m([(k, .5 * (v - .05), *f) for k, v, *f in penche], 0), ELAN=m(elan, 0), HOUPPE=m(houppe, -.08), BRAS=m(bras, -.10),
                CODE=[(x, O + c, *q) for x, c, *q in code], CHOCS=[(O + c, f, p) for c, f, p in chocs], CHARGE=charge[0], DECHARGE=charge[1], VAGUES=[(O + v[0], *v[1:]) for v in vagues])
fin_main, fin_angle = [(68, (.20, -.24)), (78, (-.62, -.08))], lambda a: [(68, a - 6), (79, a + 132)]
SEQUENCES = [{k: globals()[k] for k in ('MAIN', 'ANGLE', 'ECRASE', 'PENCHE', 'DECALE', 'ELAN', 'HOUPPE', 'BRAS', 'CODE', 'CHOCS', 'CHARGE', 'DECHARGE', 'VAGUES')},
    # la rafale : trois coups qui s'enchaînent, une estocade, et le coup de grâce
    suite([(7, (-.56, .10)), (10, (.08, -.10), 'v'), (13, (.06, -.26)), (17, (-.02, -.02), 'v'), (19, (-.02, .04)), (23, (.10, -.20), 'v'), (32, (-.52, -.16)), (35, (.34, -.12), 'v'), (43, (.32, -.12)), (50, (-.44, .30)), (53.2, (-.48, .34)), (57, (.18, -.22), 'v')] + fin_main,
          [(7, 132), (10, -14, 'v'), (13, -34), (17, 74, 'v'), (19, 84), (23, -36, 'v'), (32, -4), (35, 1, 'v'), (43, 3), (50, 146), (53.2, 150), (57, -40, 'v')] + fin_angle(-40),
          [(7, -.07), (9, .06, 'v'), (13, -.05), (16, .06, 'v'), (19, -.03), (22, .05, 'v'), (31, -.12), (35, .05, 'v'), (43, 0), (52, -.15), (55, .09, 'v'), (59, -.06), (66, 0)], [(7, -.05), (10, .14, 'v'), (17, .02, 'v'), (23, .15, 'v'), (32, -.10), (35, .20, 'v'), (43, .16), (52, -.10), (57, .16, 'v'), (68, .12)],
          [(8, .02), (16, .06), (24, 0), (31, -.05), (36, .04, 'v'), (44, .02), (52, .13), (57, -.03, 'v'), (68, 0)], [(7, .04), (11, -.22, 'v'), (17, .02, 'v'), (24, -.22, 'v'), (32, .06), (36, -.28, 'v'), (44, -.08), (52, .06), (58, -.26, 'v'), (68, -.06)], [(7, .3), (10, -.4, 'v'), (17, .2, 'v'), (23, -.4, 'v'), (32, .35), (36, -.55, 'v'), (44, -.3), (52, .55), (57, -.35, 'v'), (68, 0)],
          [('if(', 8.0, (1.32, .46), .42, -58), ('NaN', 14.6, (1.36, .10), .42, 62), ('&&', 20.4, (1.30, .62), .46, -50), ('null', 34.0, (1.56, -.02), .42, 8), ('void', 54.5, (1.36, .24), .50, -62)], [(8.0, 1.2, (1.32, .46)), (14.6, 1.1, (1.36, .10)), (20.4, 1.1, (1.30, .62)), (34.0, 1.5, (1.56, -.02)), (54.5, 2.4, (1.36, .24))], (O + 41, O + 52)),
    # les vagues : la lame chargée lance des croissants de lumière qui tranchent au loin
    suite([(8, (-.50, .22)), (11, (.10, -.14), 'v'), (17, (.08, -.20)), (26, (-.34, .42)), (31, (-.36, .46)), (34, (.16, -.18), 'v'), (39, (.12, -.32)), (43, (-.40, .20), 'v'), (50, (-.40, .42)), (53.2, (-.42, .46)), (57, (.18, -.22), 'v')] + fin_main,
          [(8, 138), (11, -22, 'v'), (17, -28), (26, 128), (31, 134), (34, -30, 'v'), (39, -52), (43, 150, 'v'), (50, 138), (53.2, 142), (57, -40, 'v')] + fin_angle(-40),
          [(8, -.08), (10, .06, 'v'), (17, 0), (30, -.15), (33, .09, 'v'), (39, -.09), (42, .08, 'v'), (52, -.15), (55, .10, 'v'), (59, -.06), (66, 0)], [(8, -.06), (11, .14, 'v'), (17, .10), (30, -.09), (34, .17, 'v'), (39, .13), (43, -.06, 'v'), (52, -.10), (57, .17, 'v'), (68, .12)],
          [(9, .03), (18, 0), (30, .14), (35, -.02, 'v'), (39, -.04), (43, .10, 'v'), (52, .15), (57, -.03, 'v'), (68, 0)], [(8, .04), (12, -.22, 'v'), (20, -.08), (30, .06), (35, -.28, 'v'), (43, .10, 'v'), (52, .04), (58, -.28, 'v'), (68, -.06)], [(8, .3), (11, -.45, 'v'), (18, -.1), (30, .55), (34, -.4, 'v'), (43, .4, 'v'), (52, .55), (57, -.35, 'v'), (68, 0)],
          [('=>', 8.9, (1.32, .40), .46, -58), ('[ ]', 35.4, (1.36, .44), .42, -70), ('var', 37.2, (1.72, -.06), .38, 74), ('++', 44.6, (1.62, .30), .46, 66), ('404', 54.5, (1.38, .22), .46, -62)], [(8.9, 1.2, (1.32, .40)), (35.4, 1.3, (1.36, .44)), (37.2, .9, (1.72, -.06)), (44.6, 1.1, (1.62, .30)), (54.5, 2.4, (1.38, .22))], (O + 20, O + 31), [(33, .16, -.10, .80), (41.6, .22, .16, .74), (54.6, .16, -.10, .92)]),
    # le bouclier : le sabre tourne devant lui et brise une pluie de caractères
    suite([(6, (-.40, .02)), (12, (.10, -.02)), (40, (.12, -.02)), (46, (-.44, .20)), (53.2, (-.48, .30)), (57, (.18, -.22), 'v')] + fin_main,
          [(6, 124), (10, 40, 'a'), (39, -1670, 'l'), (46, -1646, 'v'), (53.2, -1642), (57, -1840, 'v')] + fin_angle(-1840),
          [(8, -.05), (14, .03), (24, .01), (36, .03), (50, -.15), (55, .09, 'v'), (59, -.06), (66, 0)], [(8, .02), (14, .12), (38, .12), (50, -.10), (57, .16, 'v'), (68, .12)],
          [(8, 0), (16, .08), (28, .05), (38, .08), (50, .02), (54, .12), (59, -.03), (68, 0)], [(8, 0), (14, -.22), (26, -.16), (38, -.24), (48, .06), (53, .04), (58, -.28, 'v'), (68, -.06)], [(8, .1), (14, -.45), (26, -.30), (38, -.45), (50, .55), (57, -.35, 'v'), (68, 0)],
          [('0', 14.0, (1.42, .52), .40, -50), ('1', 17.0, (1.50, -.10), .40, 60), (';', 20.0, (1.40, .74), .42, -60), ('x', 23.0, (1.48, .20), .40, 50), ('1', 26.0, (1.36, -.40), .40, -40), ('0', 29.0, (1.46, .58), .40, 55), ('#', 32.0, (1.50, .02), .40, -55), ('?', 35.0, (1.42, .66), .42, 40), ('error', 54.5, (1.40, .20), .46, -62)], [*[(14 + 3 * i, .7, p) for i, p in enumerate([(1.42, .52), (1.50, -.10), (1.40, .74), (1.48, .20), (1.36, -.40), (1.46, .58), (1.50, .02), (1.42, .66)])], (54.5, 2.4, (1.40, .20))], (O + 40, O + 52))]
TOTAL = DEBUT + BOUCLE * NOMBRE; assert len(SEQUENCES) == NOMBRE
def placer(i):
    """La séquence de l'image i devient la courante ; renvoie l'instant dans cette séquence."""
    if i < DEBUT: globals().update(SEQUENCES[0]); return i
    n, k = divmod(i - DEBUT, BOUCLE); globals().update(SEQUENCES[n]); return DEBUT + k


# ---------- Le corps, construit une fois ----------
NEUFS, SUJETS = set(), []                                      # SUJETS : objet, partie, points au repos
def ranger(partie):
    for o in bpy.data.objects:
        if o in NEUFS: continue
        NEUFS.add(o)
        if o.type not in ('MESH', 'CURVES'): continue
        d = o.data.vertices if o.type == 'MESH' else o.data.attributes['position'].data
        P = np.empty(len(d) * 3, np.float32); d.foreach_get('co' if o.type == 'MESH' else 'vector', P); SUJETS.append((o, partie, P.reshape(-1, 3).astype(float)))


def construire(qualite, poils):
    B.scene(L * 2, qualite); s = bpy.context.scene; s.render.resolution_x, s.render.resolution_y = L * 2, H * 2; s.render.use_persistent_data = False; s.cycles.transparent_max_bounces = 256
    s.cycles.use_animated_seed = False; s.cycles.seed = 3
    G.matieres(); B.rng = np.random.default_rng(7); G.lumiere(); w = X1 - X0; z = w * H / L; c = s.camera; c.data.ortho_scale = w / E * 2; c.location = (monde_x((X0 + X1) / 2), -8, monde_z(Y0 + z / 2)); ranger(None)
    for nom in B.PARTIES:
        v = B.VOL[nom] = B.Volume(nom); V, F = v.peau(); B.objet('peau ' + nom, B.poser(V, nom, 'repos', 0), F, B.MAT['peau'], teinte=np.clip(B.au_point(B.lecture(nom)[0], v.points) * .9, 0, 1)); B.pelage(v, 'repos', 0, poils); ranger(nom)
    G.visage(B.VOL['corps']); ranger('corps')
    for p in G.PIECES: G.armure((p,)); ranger({'sabre': 'sabre', 'pans': 'pans', 'brassard_g': 'gauche', 'brassard_d': 'droit'}.get(p, 'corps'))
    for i, (o, p, P) in enumerate(SUJETS): # le fourreau et sa bague restent dans le dos ; la poignée suit la main
        if p == 'sabre' and o.name.split('.')[0] in ('fourreau', 'bague'): SUJETS[i] = (o, 'corps', P)


def forger():
    """La lame, couchée sur x, depuis la garde : la même que katana.py, tranchant allumé."""
    m = G.acier('lame nue', (150, 170, 244), .22, 1, .22); f = G.acier('fil', (150, 178, 255), .3, 0, 1.6); g, n = .205, 60; V, F, T = [], [], []
    for u in np.linspace(0, 1, n):
        w = .058 * (1 - .18 * u) * min(1, ((1 - u) / .12 + .02) ** .62); c = .07 * u * u; x = g + LAME * u; V += [(x, 0, c - w), (x, -.020 * min(1, (1 - u) / .1 + .1), c + .012), (x, 0, c + w * .8), (x, .020, c + .012)]; T.append((x, 0, c - w))
    for i in range(n - 1): F += [(i * 4 + j, i * 4 + (j + 1) % 4, (i + 1) * 4 + (j + 1) % 4, (i + 1) * 4 + j) for j in range(4)]
    l = [B.objet('lame', V, F, m, lisse=False), G.tube(T, [.010] * n, 'tranchant', f, 10)]
    for o in l: NEUFS.add(o)
    return l


def plier(P, partie, t):
    """Place des points à l'image t. Le corps s'écrase, penche et saute ; les bras suivent."""
    P = P.copy(); q, p, d, s, k = float(ECRASE(t)), float(PENCHE(t)), float(DECALE(t)), SAUT(t), float(HOUPPE(t)); w = 2 * math.pi * (t - O) / BOUCLE; q += .010 * math.sin(3 * w) * douce(t / 8)
    if partie in ('pied_g', 'pied_d'):
        P[:, 0] += d * .7 + (.03 * math.sin(2 * w + (0 if partie == 'pied_g' else 1.4)) - .05 * p / .1) * douce(t / 20); P[:, 2] += s - (.045 + .02 * math.sin(2 * w + (2 if partie == 'pied_g' else 0))) * douce((t - 9) / 12); return P
    if partie == 'droit': P = B.tourner(P, B.PIVOT['droit'], float(BRAS(t)))
    if partie == 'pans':                                       # les pans du bandeau claquent au vent du sabre
        f = np.clip((P[:, 0] - .36) / .5, 0, 1); f = f * f * douce(t / 8); P[:, 2] += f * (.07 * np.sin(4 * w - P[:, 0] * 6) - k * .8 + .04); P[:, 0] -= f * abs(k) * .35
    z = P[:, 2] + .95; h = np.clip(z / 1.9, 0, 1.2); P[:, 0] = -.04 + (P[:, 0] + .04) * (1 - q * .62); P[:, 2] = -.95 + z * (1 + q)
    P[:, 0] += d + p * h ** 1.5 * 1.5; b = np.clip((z - 1.2) / .7, 0, 1) ** 2; P[:, 0] += k * b; P[:, 2] += s - abs(k) * b * .25
    return P


BASE = monde(v2(*B.PIVOT['gauche'])); PATTE = np.array([-.648, -.439]) # l'épaule gauche, et le creux de la patte, au repos
def bras(P, t):
    """Le bras gauche tient le sabre : l'épaule glisse un peu, il se tourne et s'étire vers la main."""
    m = MAIN(t) + [0, SAUT(t)]; e = BASE + (m - PATTE) * .62; a, b = PATTE - BASE, m - e; u = douce(t / 6); r = math.atan2(b[1], b[0]) - math.atan2(a[1], a[0]); r = (r + math.pi) % (2 * math.pi) - math.pi; l = np.clip(np.linalg.norm(b) / np.linalg.norm(a), .85, 1.45); a = a / np.linalg.norm(a)
    x, z = P[:, 0] - BASE[0], P[:, 2] - BASE[1]; lg = (x * a[0] + z * a[1]) * l; tr = (-x * a[1] + z * a[0]) / math.sqrt(l); x, z = lg * a[0] - tr * a[1], lg * a[1] + tr * a[0]; c, s = math.cos(r), math.sin(r)
    return np.stack([e[0] + c * x - s * z, P[:, 1] - .34 * u, e[1] + s * x + c * z], -1)


# ---------- Les effets ----------
def lumineux(nom, force):
    """Lumière pure : couleur et transparence peintes sur chaque point (attribut « teinte »), comme dans katana.py. Elle n'éclaire pas la scène."""
    m = bpy.data.materials.new(nom); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); n = t.nodes.new
    a, e, v, x, s = n('ShaderNodeVertexColor'), n('ShaderNodeEmission'), n('ShaderNodeBsdfTransparent'), n('ShaderNodeMixShader'), n('ShaderNodeOutputMaterial'); a.layer_name = 'teinte'; e.inputs[1].default_value = force
    for p, q in ((a.outputs[0], e.inputs[0]), (a.outputs[1], x.inputs[0]), (v.outputs[0], x.inputs[1]), (e.outputs[0], x.inputs[2]), (x.outputs[0], s.inputs[0])): t.links.new(p, q)
    return m


RANG = [0]
def feu(nom, V, F, T):
    RANG[0] = RANG[0] % 400 + 1; V = [(x, y - RANG[0] * .0004, z) for x, y, z in V] # jamais deux lumières dans le même plan : elles se mangeraient
    me = bpy.data.meshes.new(nom); me.from_pydata([tuple(map(float, v)) for v in V], [], F); me.update(); a = me.color_attributes.new('teinte', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', np.clip(np.array(T, np.float32), 0, 1).ravel()); me.materials.append(FEU)
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); o.visible_shadow = o.visible_diffuse = o.visible_glossy = o.visible_transmission = False; return o


BLEU_, PALE_, BLANC = lin((62, 92, 255)), lin((116, 150, 255)), lin((196, 214, 255))
def lueur(x, z, r, c, a, y, n=14, m=56, rz=None):
    """Un disque de lumière qui s'éteint vers le bord."""
    if a < .01: return
    V, T, F = [(x, y, z)], [(*c, a)], []
    for i in range(1, n + 1):
        q = i / n
        for j in range(m): w = j / m * 2 * math.pi; V.append((x + math.cos(w) * r * q, y, z + math.sin(w) * (rz or r) * q)); T.append((*c, a * (1 - q) ** 2.1))
    F = [(0, 1 + j, 1 + (j + 1) % m) for j in range(m)] + [(1 + (i - 1) * m + j, 1 + i * m + j, 1 + i * m + (j + 1) % m, 1 + (i - 1) * m + (j + 1) % m) for i in range(1, n) for j in range(m)]
    feu('lueur', V, F, T)


def anneau(x, z, r, l, a, y):
    if a < .01: return
    m, V, T, F = 96, [], [], []
    for d, f in ((-l * 4, 0), (-l, .30), (-l * .3, 1), (l * .3, 1), (l, .30), (l * 2.5, 0)):
        for j in range(m): w = j / m * 2 * math.pi; V.append((x + math.cos(w) * (r + d), y, z + math.sin(w) * (r + d) * .92)); T.append((*(BLANC if f == 1 else PALE_), a * f))
    feu('anneau', V, [(i * m + j, (i + 1) * m + j, (i + 1) * m + (j + 1) % m, i * m + (j + 1) % m) for i in range(5) for j in range(m)], T)


def trait(p, q, l, c, a, y):
    """Une étincelle : une pointe effilée de p vers q."""
    p, q = np.array(p), np.array(q); u = q - p; n = np.linalg.norm(u)
    if n < 1e-4 or a < .02: return
    u = u / n; w = np.array([-u[1], u[0]]) * l; P = [p, q + w * .8 - u * l, q + u * l, q - w * .8 - u * l]; feu('étincelle', [(v[0], y, v[1]) for v in P], [(0, 1, 2, 3)], [(*c, 0), (*c, a), (*BLANC, a), (*c, a)])


def croix(x, z, taille, a, y=-2.2, tour=0):
    if a < .03: return
    V, F, T = [], [], []
    for w, l in ((0, 1.), (math.pi / 2, .8), (math.pi, 1.), (-math.pi / 2, .8)):
        n = len(V); u, v = np.array([math.cos(w + tour), math.sin(w + tour)]), np.array([-math.sin(w + tour), math.cos(w + tour)]); o = np.array([x, z]); e = .055 * taille
        for p, c in ((o, (*lin((255, 255, 255)), a)), (o + u * .1 * taille + v * e, (*BLANC, a)), (o + u * l * taille, (*PALE_, 0)), (o + u * .1 * taille - v * e, (*BLANC, a))): V.append((p[0], y, p[1])); T.append(c)
        F.append((n, n + 1, n + 2, n + 3))
    feu('éclat', V, F, T); lueur(x, z, taille * .45, PALE_, a * .8, y + .02)


def trainee(t):
    """La place que la lame vient de balayer, de plus en plus transparente."""
    if t < 12.2: return
    k, m, dure = 60, 10, 2.6; S = [lame(max(t - dure * (1 - i / k), 12)) for i in range(k + 1)]
    an = np.unwrap([a for _, a in S]); sens = np.sign(an[-1] - an[-4]); j = k
    while j and (an[j] - an[j - 1]) * sens > 1e-4: j -= 1      # seulement depuis que la lame tourne dans ce sens : elle ne se recouvre pas
    if k - j < 4: return
    S, an, k = S[j:], an[j:], k - j; balaye = abs(an[-1] - an).max()
    if balaye < .22: return
    V, F, T = [], [], []; fort = min(1, balaye / 1.2)
    for i, ((h, _), a) in enumerate(zip(S, an)):
        u = i / k; reste = abs(an[-1] - a); f = u ** 1.1 * fort * (1 - douce((reste - 3.2) / 1.6)) # jamais plus d'un demi-tour de traînée
        for j in range(m):
            q = j / (m - 1); r = .34 + (.205 + LAME - .34) * q; b = .07 * max(0, (r - .205) / LAME) ** 2; v = q ** 4 * u ** 2.4; c = np.array(BLEU_) * (1 - v) + np.array(BLANC) * v
            V.append((h[0] + r * math.cos(a) - b * math.sin(a), -1.62, h[1] + r * math.sin(a) + b * math.cos(a))); T.append((*c, f * (.03 + .92 * q ** 2.2) * (1 if j < m - 1 else .35)))
    for i in range(k):
        for j in range(m - 1): F.append((i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j))
    feu('traînée', V, F, T)


def effets(t):
    en_boucle = t >= DEBUT; w = (t - DEBUT) / BOUCLE; brille = douce((t - 6) / 10)
    def depuis(c): # images écoulées depuis un choc ; ceux de la fin de la boucle débordent sur son début
        e = t - c
        if c < DEBUT: return e * 1.5
        return e + BOUCLE if en_boucle and c >= DEBUT and e < -BOUCLE / 2 else e
    # derrière lui : la lumière, qui respire, et les rayons du grand choc
    grand = math.exp(-max(depuis(O + 54.5), 0) / 24 * 2.4) if depuis(O + 54.5) > 0 else 0; charge = douce((t - CHARGE) / 7) * (1 - douce((t - DECHARGE) / 3)); tire = math.exp(-(t - 12) / 24 * 3) * (1 - douce((t - 14) / 7)) if t > 12 else 0
    lueur(-.05, .10, 1.55, BLEU_, brille * (.30 + .03 * math.sin(w * 6 * math.pi)) + .30 * grand + .14 * charge + .22 * tire, 1.6)
    if grand > .04:
        for i in range(18):
            a = i / 18 * 2 * math.pi + .12 + depuis(O + 54.5) * .008; l, e = 1.62, .014 + .034 * hasard(i); V = [(-.05, 1.5, 0)] + [(-.05 + math.cos(a + s * e) * l, 1.5, math.sin(a + s * e) * l) for s in (-1, 1)]; feu('rayon', V, [(0, 1, 2)], [(*PALE_, .55 * grand), (*BLEU_, 0), (*BLEU_, 0)])
    # sous ses pieds, le souffle qui le porte
    s = SAUT(t); porte = douce((t - 8) / 12); lueur(-.03, -1.03, .74 + .25 * s, BLEU_, porte * (.72 - .8 * s), .8, rz=.13)
    for i in range(3):
        p = (w * 4 + i / 3) % 1; V, T, r_ = [], [], .16 + .52 * p
        for d, f in ((-.03, 0), (0, 1), (.03, 0)):
            for j in range(64): a = j / 32 * math.pi; V.append((-.03 + math.cos(a) * (r_ + d), .75, -1.02 + math.sin(a) * (r_ + d) * .16)); T.append((*PALE_, f * porte * math.sin(math.pi * p) * .65))
        feu('souffle', V, [(q * 64 + j, (q + 1) * 64 + j, (q + 1) * 64 + (j + 1) % 64, q * 64 + (j + 1) % 64) for q in range(2) for j in range(64)], T)
    # le décor file vers la gauche : des traits de vitesse, plus rapides que le code
    for i in range(20):
        k = 5 + i % 4; p = (hasard(i + 300) + w * k) % 1; x = 2.45 - 4.7 * p; z = -1.0 + 2.7 * ((i + hasard(i + 330)) / 20); l = .30 + .35 * hasard(i + 360); f = brille * douce(p / .16) * douce((1 - p) / .22) * (.34 + .3 * hasard(i + 390)); y = 1.3 if i % 5 else -1.9
        feu('vitesse', [(x, y, z), (x + .04, y, z + .008), (x + l, y, z), (x + .04, y, z - .008)], [(0, 1, 2, 3)], [(*PALE_, f), (*PALE_, f), (*BLEU_, 0), (*PALE_, f)])
    # l'énergie rentre dans l'étoile de son ventre avant le grand saut
    et = plier(np.array([[(1026 - 966) / 966, -1., (966 - 1236) / 966]]), 'corps', t)[0]
    if charge > .02:
        for i in range(40):
            p = (hasard(i) + (t - O) / 24 * (1.1 + hasard(i + 50))) % 1; a = hasard(i + 99) * 2 * math.pi; r = 1.45 * (1 - p) ** 1.6 + .08; q = r + .16 * (1 - p) + .03; u = np.array([math.cos(a), math.sin(a)]); trait(et[[0, 2]] + u * q, et[[0, 2]] + u * r, .010, PALE_, charge * p, -1.7)
        lueur(et[0], et[2], .55, PALE_, .75 * charge, -1.68)
    # chaque choc : l'éclair, l'anneau, les étincelles
    for k, (c, f, (x, z)) in enumerate(CHOCS):
        e = depuis(c) / 24
        if not 0 <= e < 1.1: continue
        lueur(x, z, .40 + .22 * f, PALE_, .85 * math.exp(-e * 12), -1.9); d = e / (.36 + .10 * f)
        if d < 1: anneau(x, z, (1 - (1 - d) ** 3) * (.34 + .34 * f), .012 + .016 * (1 - d), .9 * (1 - d) ** 1.4, -1.75)
        for i in range(round(14 + 12 * f)):
            s = k * 100 + i; a = hasard(s) * 2 * math.pi; v = (1.1 + 3.0 * hasard(s + .3)) * (.55 + .30 * f); vie = .25 + .5 * hasard(s + .6); o = e / vie
            pos = lambda q: (x + math.cos(a) * v * (1 - math.exp(-5 * q)) / 5 - 1.1 * q, z + math.sin(a) * v * (1 - math.exp(-5 * q)) / 5 - .9 * q * q)
            if o < 1: trait(pos(max(e - .05, 0)), pos(e), .016 * (1 - o) + .004, PALE_ if i % 3 else BLANC, 1 - o * o, -1.95)
    # les lames de lumière qu'il lance
    for d, z, incl, taille in VAGUES:
        e = (t - d) / 24
        if not 0 <= e < .42: continue
        x = .55 + 4.2 * e; g = taille * (.75 + .9 * e); a = min(1, e / .05) * (1 - douce((e - .20) / .20)); V, T, F, n, m = [], [], [], 40, 7
        for i in range(n + 1):
            w = -1.15 + 2.3 * i / n; ep = .34 * math.cos(w / 1.15 * math.pi / 2) ** .8 + .004
            for j in range(m):
                q = j / (m - 1); r_ = g * (1 - ep * (1 - q)); u, v = math.cos(w) * r_ - g * .8, math.sin(w) * r_ * 1.12; c = np.array(BLEU_) * (1 - q ** 3) + np.array(BLANC) * q ** 3
                V.append((x + u * math.cos(incl) - v * math.sin(incl), -1.72, z + u * math.sin(incl) + v * math.cos(incl))); T.append((*c, a * (.06 + .94 * q ** 1.6)))
        F = [(i * m + j, i * m + j + 1, (i + 1) * m + j + 1, (i + 1) * m + j) for i in range(n) for j in range(m - 1)]; feu('vague', V, F, T); lueur(x, z, g * .9, BLEU_, .45 * a, -1.70)
    # les braises bleues qui montent
    for i in range(24):
        p = (hasard(i + 7) + w * (1 + i % 2)) % 1; x = 2.3 - 4.2 * p; lueur(x, -.95 + 2.1 * hasard(i + 40) + .5 * p + .05 * math.sin(2 * math.pi * (w * 2 + hasard(i))), .030 + .026 * hasard(i + 2), PALE_, brille * math.sin(p * math.pi) * .95, .9 if i % 3 else -1.8, 5, 16)
    # l'éclat du sabre qui sort, puis celui de la lame quand il tient la pose
    h, a = lame(t); bout = lambda r: h + np.array([math.cos(a), math.sin(a)]) * r
    if 9 < t < 14: croix(*(PRISE + np.array([math.cos(INCL), math.sin(INCL)]) * .24), .62, math.sin(math.pi * (t - 9) / 5))
    e = (t - O - 58) / 10
    if 0 < e < 1: croix(*bout(.35 + 1.0 * douce(e)), .50, math.sin(math.pi * e), tour=.25 * e)
    e = (t - 15) / 7
    if 0 < e < 1: croix(*bout(1.28), .40, math.sin(math.pi * e))


# ---------- Le code ----------
POLICE = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf') if os.path.exists(f)), None)
def lettres(texte, taille):
    """Un mot de code, en relief."""
    c = bpy.data.curves.new('code', 'FONT'); c.body = texte; c.align_x, c.align_y = 'CENTER', 'CENTER'; c.size = taille; c.extrude = .055; c.bevel_depth = .009; c.resolution_u = 6
    if POLICE: c.font = bpy.data.fonts.load(POLICE, check_existing=True)
    o = bpy.data.objects.new('code', c); bpy.context.collection.objects.link(o); bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    V = np.array([v.co for v in me.vertices]); m = (V.max(0) + V.min(0)) / 2
    for v in me.vertices: v.co -= Vector(m)
    me.materials.clear(); me.materials.append(FACE); me.materials.append(FLANC); me.materials.append(COUPE)
    for p in me.polygons: p.material_index = 0 if p.normal.z > .5 else 1
    return me


def moitie(me, angle, cote):
    """Une moitié du mot, coupée net en biais ; la tranche est allumée."""
    b = bmesh.new(); b.from_mesh(me); n = Vector((-math.sin(angle), math.cos(angle), 0)) * cote; r = bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=(0, 0, 0), plane_no=n, clear_inner=True)
    f = bmesh.ops.contextual_create(b, geom=[g for g in r['geom_cut'] if isinstance(g, bmesh.types.BMEdge)])['faces'] if r['geom_cut'] else []
    for x in f: x.material_index = 2
    m = bpy.data.meshes.new('moitié'); b.to_mesh(m); b.free()
    for x in (FACE, FLANC, COUPE): m.materials.append(x)
    return m


def mettre(me, x, y, z, r, s, incl=0):
    o = bpy.data.objects.new('mot', me); bpy.context.collection.objects.link(o); o.matrix_world = Matrix.Translation((x, y, z)) @ Matrix.Rotation(r, 4, 'Y') @ Matrix.Rotation(incl, 4, 'Z') @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Scale(max(s, 1e-3), 4)


def code(t):
    # au loin, des bouts de code plus petits et plus lents
    if t > 9:
        for i, me in enumerate(LOINS):
            p = ((i * 7 % len(LOINS) + .6 * hasard(i + 500)) / len(LOINS) + (t - DEBUT) / BOUCLE * 2) % 1; mettre(me, 2.35 - 4.5 * p, 1.4, -.85 + 2.35 * ((i * 5 % len(LOINS) + .5 * hasard(i + 520)) / len(LOINS)), .15 * math.sin(6.28 * (p + i)), douce((t - 9) / 8) * douce(p / .08) * douce((1 - p) / .12) * (.7 + .5 * hasard(i + 540)), .4 * math.sin(6.28 * (p * 2 + i)))
    for i, (texte, c, p, taille, coupe) in enumerate(CODE):
        me, m1, m2 = MOTS[texte, taille, coupe]; e = (t - c) / 24; p = np.array(p)
        if -.42 < e < 0: mettre(me, p[0] - VITE * e, -1.5, p[1] + .05 * math.sin(e * 14 + i), .10 * math.sin(e * 20 + i), douce((e + .42) / .14), .35 * math.sin(e * 11 + i)) # il fonce sur Bob
        elif 0 <= e < .95:                                     # tranché : les deux moitiés s'écartent et filent derrière lui
            a = math.radians(coupe); f = 1 - douce((e - .62) / .33)
            for m, k in ((m1, 1), (m2, -1)): d = np.array([-math.sin(a), math.cos(a)]) * k; b = 1 if d[1] > 0 else -1; g = p + d * (.035 + .16 * (1 - math.exp(-6 * e))) + [-VITE * .92 * e, b * .85 * (1 - math.exp(-3 * e))]; mettre(m, g[0], -1.5 if e < .11 else .95, g[1], -b * e * 3.4, f, k * e * 2.2)


# ---------- Une image ----------
def image(i):
    RANG[0] = 0
    t = placer(i)
    for o in [o for o in bpy.data.objects if o not in NEUFS]: bpy.data.objects.remove(o)
    for me in [m for m in bpy.data.meshes if not m.users]: bpy.data.meshes.remove(me)
    for o, partie, P in SUJETS:
        if partie in (None, 'sabre'): continue
        Q = bras(P, t) if partie == 'gauche' else plier(P, partie, t); d = o.data
        if o.type == 'MESH': d.vertices.foreach_set('co', Q.astype(np.float32).ravel()); d.update()
        else: d.attributes['position'].data.foreach_set('vector', Q.astype(np.float32).ravel()); d.update_tag()
    # le sabre : dans le dos tant que la main ne l'a pas pris, puis devant lui
    m, a = lame(t); dehors = t >= 11.5; repos = Matrix.Translation((PRISE[0], .55, PRISE[1])) @ Matrix.Rotation(-INCL, 4, 'Y')
    if t <= 8.01: k = plier(np.array([[PRISE[0], .55, PRISE[1]]]), 'corps', t)[0]; M_ = Matrix.Translation(k) @ Matrix.Rotation(-INCL, 4, 'Y')
    elif not dehors: M_ = Matrix.Translation((*m[:1], .55, m[1])) @ Matrix.Rotation(-INCL, 4, 'Y')
    else: M_ = Matrix.Translation((m[0], -1.35, m[1])) @ Matrix.Rotation(-a, 4, 'Y')
    for o, partie, _ in SUJETS:
        if partie == 'sabre': o.matrix_world = M_ @ repos.inverted()
    for o in ACIERS: o.matrix_world = M_; o.hide_render = not dehors
    # les yeux et l'étoile s'allument à chaque coup
    vif = max([math.exp(-(t - c) / 24 * (5 if c >= DEBUT else 9)) * min(f, 1.4) for c, f, _ in CHOCS if t >= c] + [0]); ch = douce((t - CHARGE) / 7) * (1 - douce((t - DECHARGE - 11) / 6)); allume = max(vif, ch)
    for n, b in (('oeil', .95), ('etoile', .85), ('vif', 1.1), ('trait', .9)): G.M[n].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = b * (1 + (1.5 if n in ('oeil', 'etoile') else .5) * allume)
    # la secousse de l'écran
    x = z = 0
    for c, f, _ in CHOCS:
        e = (t - c) / 24
        if 0 < e < .7: q = f * math.exp(-e * 9) * .022; x += math.sin(e * 71) * q; z += math.cos(e * 83) * q
    CAM.location = (CX + x, -8, CZ + z)
    code(t); trainee(t); effets(t)


if __name__ == '__main__':
    qualite, poils = int(os.environ.get('QUALITE') or 14), float(os.environ.get('POILS') or 1)
    construire(qualite, poils); ACIERS = forger(); FEU = lumineux('feu', 1.)
    FACE, FLANC, COUPE, LOIN = G.acier('code', (255, 112, 86), .4, 0, 1.0), G.acier('flanc', (132, 40, 30), .4, .2, .25), G.acier('coupe', (255, 226, 214), .4, 0, 1.6), G.acier('loin', (206, 82, 62), .6, 0, .45) # les ennemis sont corail, Bob et son sabre bleus (demande du propriétaire)
    MOTS = {}
    for texte, _, _, taille, coupe in [c for q in SEQUENCES for c in q['CODE']]: me = lettres(texte, taille); MOTS[texte, taille, coupe] = (me, moitie(me, math.radians(coupe), 1), moitie(me, math.radians(coupe), -1))
    LOINS = [lettres(x, .20) for x in ('0', ';', '</', '1', '{', '=>', '01', '}', '#', '()', '!=', '/*')]
    for me in LOINS:
        me.materials[0] = me.materials[1] = LOIN
    for l in [*MOTS.values(), LOINS]:
        for m in l: m.use_fake_user = True
    CAM = bpy.context.scene.camera; CX, _, CZ = CAM.location; r = bpy.context.scene.render
    r.resolution_percentage = int(os.environ.get('ECHELLE') or 100)
    l = range(TOTAL); ch = sys.argv[2] if len(sys.argv) > 2 else ''
    if ch: l = [i for p in ch.split(',') for i in (range(int(p.split('-')[0]), int(p.split('-')[1]) + 1) if '-' in p else [int(p)])]
    for i in l:
        f = f'{D}/c{i:03d}.png'
        if not ch and os.path.exists(f): continue              # une fabrication interrompue reprend où elle en était
        image(i); B.rendre(f)
    if len(sys.argv) > 3: bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[3]), compress=True)
