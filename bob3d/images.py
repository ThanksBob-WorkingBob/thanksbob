"""Tire des rendus de bob.py les images de l'app et du site : python images.py dossier [visages]"""
import os, shutil, sys
import numpy as np
from PIL import Image
D, R = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CADRE, E, DX, DY = 2.24, .9751, .0126, -.0029 # place du dessin dans l'image de l'app (repères u de docs/js/bob.js)
lire = lambda n: Image.open(f'{D}/{n}.png').convert('RGBa')


def carre(im, x, y, cote, taille):
    """Le carré (x, y, cote) des repères u, en « taille » points."""
    f = lambda v, d: (.5 + ((v - d) / E - .5) * 2 / CADRE) * im.width
    return im.transform((taille, taille), Image.EXTENT, (f(x, DX), f(y, DY), f(x + cote, DX), f(y + cote, DY)), Image.BICUBIC)


def ecrire(im, f, **o): im.convert('RGBA').save(os.path.join(R, f), **o); print(f, os.path.getsize(os.path.join(R, f)) // 1024, 'ko')


def apple(*l): # les mêmes images pour l'app Apple
    for n in l: shutil.copy(os.path.join(R, f'docs/img/{n}.webp'), os.path.join(R, f'apple/ThanksBob/Bob/{n}.webp'))


w = dict(quality=86, alpha_quality=92, method=6)
def visages(): # les quatre mines, dans l'ordre attendu par docs/js/bob.js
    p = Image.new('RGBa', (800, 800))
    for i, n in enumerate(('dodo', 'surprise', 'clin', 'pense')): p.paste(carre(lire(n), .335, .30, .32, 400), (i % 2 * 400, i // 2 * 400))
    ecrire(p, 'docs/img/bob-visages.webp', **w); apple('bob-visages')
visages()
if sys.argv[2:] == ['visages']: sys.exit()
entier = carre(lire('entier'), -.02, -.025, 1.03, 1200)
ecrire(entier, 'docs/img/bob.webp', **w)
ecrire(carre(lire('corps'), 0, -.05, 1.05, 1200), 'docs/img/bob-corps.webp', **w)
p = Image.new('RGBa', (800, 400)); p.paste(carre(lire('bras'), .60, .37, .32, 400), (0, 0)); p.paste(carre(lire('rire'), .335, .30, .32, 400), (400, 0))
ecrire(p, 'docs/img/bob-pieces.webp', **w); apple('bob-corps', 'bob-pieces')
ecrire(entier.resize((720, 720), Image.LANCZOS), 'apple/ThanksBob/Assets.xcassets/Bob.imageset/bob.png', optimize=True)
# image de partage du site, dans son dépôt (thanksbob-site, cloné à côté de celui-ci, ou SITE=dossier) : Bob à droite du logo, dans une lueur bleue sur fond nuit
def nuit(l, h, cx, cy):
    y, x = np.mgrid[:h, :l]; d = np.hypot((x - cx) / 560, (y - cy) / 400).clip(0, 1); e = [0, .4, .7, 1]; c = [(49, 72, 196), (28, 41, 112), (15, 21, 56), (8, 10, 23)]
    a = np.stack([np.interp(d, e, [k[i] for k in c]) for i in range(3)], 2) + np.random.default_rng(1).uniform(-.5, .5, (h, l, 1))
    return Image.fromarray(a.round().clip(0, 255).astype('uint8'))
f = os.path.join(os.environ.get('SITE') or os.path.join(R, '..', 'thanksbob-site', 'site'), 'img/partage.png'); im = Image.open(f).convert('RGB'); im.paste(nuit(1200, 630, 900, 315), (0, 0))
nom = Image.open(os.path.join(R, 'apple/ThanksBob/Assets.xcassets/Logo.imageset/logo-sombre.png')).convert('RGBA').resize((560, 80), Image.LANCZOS); im.paste(nom, (60, 275), nom)
b = entier.resize((570, 570), Image.LANCZOS).convert('RGBA'); im.paste(b, (650, 45), b); im.save(f, optimize=True)
