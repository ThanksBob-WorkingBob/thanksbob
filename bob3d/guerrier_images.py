"""Tire des couches de guerrier.py les images de l'app et celles de l'animation du site : python guerrier_images.py dossier"""
import json, os, re, sys
from PIL import Image
D, R = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CADRE, E, DX, DY = 2.24, .9751, .0126, -.0029 # comme images.py : la place du dessin dans l'image de l'app
ENTIER = (-.02, -.025, 1.03); W = dict(quality=86, alpha_quality=92, method=6)


def carre(nom, x, y, cote, taille):
    """Le carré (x, y, cote) des repères u de docs/js/bob.js, en « taille » points."""
    im = Image.open(f'{D}/{nom}.png').convert('RGBa'); f = lambda v, d: (.5 + ((v - d) / E - .5) * 2 / CADRE) * im.width
    return im.transform((taille, taille), Image.EXTENT, (f(x, DX), f(y, DY), f(x + cote, DX), f(y + cote, DY)), Image.BICUBIC)


def ecrire(im, f): im.convert('RGBA').save(os.path.join(R, f), **W); print(f, im.size, os.path.getsize(os.path.join(R, f)) // 1024, 'ko')


# --- l'application : mêmes découpes que pour Bob, plus le sabre
ecrire(carre('entier', *ENTIER, 1200), 'docs/img/guerrier.webp')
ecrire(carre('corps', 0, -.05, 1.05, 1200), 'docs/img/guerrier-corps.webp')
ecrire(carre('sabre', 0, -.05, 1.05, 1000), 'docs/img/guerrier-sabre.webp')
p = Image.new('RGBa', (800, 400)); p.paste(carre('bras', .60, .37, .32, 400), (0, 0)); p.paste(carre('rire', .335, .30, .32, 400), (400, 0)); ecrire(p, 'docs/img/guerrier-pieces.webp')
p = Image.new('RGBa', (800, 800))
for i, n in enumerate(('dodo', 'surprise', 'clin', 'pense')): p.paste(carre(n, .335, .30, .32, 400), (i % 2 * 400, i // 2 * 400))
ecrire(p, 'docs/img/guerrier-visages.webp')
# --- le site, dans son dépôt (thanksbob-site, cloné à côté de celui-ci, ou SITE=dossier) : Bob sans équipement, puis une planche avec chaque pièce, rognée. Sa place est notée dans guerrier.js.
SITE = os.path.abspath(os.environ.get('SITE') or os.path.join(R, '..', 'thanksbob-site', 'site'))
if not os.path.isdir(SITE): sys.exit('images du site non refaites : clonez thanksbob-site à côté de ce dépôt')
T = 1000; ecrire(carre('nu', *ENTIER, T), SITE + '/img/guerrier-nu.webp')
places, x, y, haut, l = {}, 0, 0, 0, 1024; planche = Image.new('RGBa', (l, 2048)); bas = 0
for nom, im in sorted(((n, carre(n, *ENTIER, T)) for n in ('sabre', 'bras_nus', 'pans', 'rang2', 'rang1', 'rang0', 'etoile', 'bandeau', 'brassard_g', 'brassard_d')), key=lambda c: -(lambda b: b[3] - b[1])(c[1].getbbox())):
    b = im.getbbox(); b = (max(b[0] - 1, 0), max(b[1] - 1, 0), min(b[2] + 1, T), min(b[3] + 1, T)); w, h = b[2] - b[0], b[3] - b[1]
    if x + w > l: x, y, haut = 0, y + haut + 2, 0
    planche.paste(im.crop(b), (x, y)); places[nom] = [x, y, w, h, b[0], b[1]]; x += w + 2; haut = max(haut, h); bas = max(bas, y + h)
ecrire(planche.crop((0, 0, l, bas)), SITE + '/img/guerrier-planche.webp')
f = SITE + '/guerrier.js'; s = open(f).read()
s, n = re.subn(r'const PLACES = \{.*?\};', 'const PLACES = ' + json.dumps(places).replace('"', '') + ';', s); assert n == 1; open(f, 'w').write(s)
