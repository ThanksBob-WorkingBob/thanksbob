"""Tire des rendus de bob.py les images de l'app et du site : python images.py dossier"""
import os, sys
from PIL import Image
D, R = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
CADRE, E, DX, DY = 2.24, .9751, .0126, -.0029 # place du dessin dans l'image de l'app (repères u de docs/js/bob.js)
lire = lambda n: Image.open(f'{D}/{n}.png').convert('RGBa')


def carre(im, x, y, cote, taille):
    """Le carré (x, y, cote) des repères u, en « taille » points."""
    f = lambda v, d: (.5 + ((v - d) / E - .5) * 2 / CADRE) * im.width
    return im.transform((taille, taille), Image.EXTENT, (f(x, DX), f(y, DY), f(x + cote, DX), f(y + cote, DY)), Image.BICUBIC)


def ecrire(im, f, **o): im.convert('RGBA').save(os.path.join(R, f), **o); print(f, os.path.getsize(os.path.join(R, f)) // 1024, 'ko')


w = dict(quality=86, alpha_quality=92, method=6)
entier = carre(lire('entier'), -.02, -.025, 1.03, 1200)
ecrire(entier, 'docs/img/bob.webp', **w)
ecrire(carre(lire('corps'), 0, -.05, 1.05, 1200), 'docs/img/bob-corps.webp', **w)
p = Image.new('RGBa', (800, 400)); p.paste(carre(lire('bras'), .60, .37, .32, 400), (0, 0)); p.paste(carre(lire('rire'), .335, .30, .32, 400), (400, 0))
ecrire(p, 'docs/img/bob-pieces.webp', **w)
ecrire(entier.resize((720, 720), Image.LANCZOS), 'apple/ThanksBob/Assets.xcassets/Bob.imageset/bob.png', optimize=True)
# image de partage : Bob à droite du logo
f = os.path.join(R, 'docs/site/img/partage.png'); im = Image.open(f).convert('RGB'); im.paste((20, 51, 255), (0, 0, 680, 630)); im.paste((185, 198, 255), (680, 0, 1200, 630))
nom = Image.open(os.path.join(R, 'apple/ThanksBob/Assets.xcassets/Logo.imageset/logo-sombre.png')).convert('RGBA').resize((560, 80), Image.LANCZOS); im.paste(nom, (60, 275), nom)
b = entier.resize((570, 570), Image.LANCZOS).convert('RGBA'); im.paste(b, (660, 45), b); im.save(f, optimize=True)
