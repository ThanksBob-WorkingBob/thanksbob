"""Fond la scène dans la nuit du mail (#070a18) : une lueur derrière l'armure, et des bords qui s'éteignent. python armure_fondre.py rendu.png sortie.png largeur"""
import sys
import numpy as np
from PIL import Image, ImageFilter
def ouvrir(f): im = Image.open(f).convert('RGBA'); w, h = im.size; return im.crop((round(w * .1218), round(h * .0252), round(w * .8846), round(h * .9542)))   # resserré autour de l'armure
im = ouvrir(sys.argv[1]); L = int(sys.argv[3]); W, H = im.size; NUIT = np.array([7, 10, 24.])
a = np.asarray(im, np.float32); A = a[..., 3:] / 255; Y, X = np.mgrid[0:H, 0:W]; x, y = X / W - .5, Y / H
douce = lambda t: (lambda t: t * t * (3 - 2 * t))(np.clip(t, 0, 1))
g = np.exp(-((x / .30) ** 2 + ((y - .52) / .30) ** 2))[..., None]                   # la lueur bleue derrière
fond = NUIT + g * (np.array([34, 52, 150.]) - NUIT) * .40 * douce(y / .25)[..., None] * douce((.5 - np.abs(x)) / .2)[..., None] * douce((1 - y) / .2)[..., None]
# les objets restent nets, le sol et la lueur s'éteignent vers les bords
objets = np.asarray(ouvrir(sys.argv[1].replace('.png', '-objets.png')).resize((W, H)), np.float32)[..., 3] / 255
ombre = douce((1.02 - np.sqrt((x / .50) ** 2 + ((y - .66) / .36) ** 2)) / .72)                    # le sol : une flaque de lumière, sans bord ni horizon
m = np.maximum(ombre, objets)
o = fond * (1 - A * m[..., None]) + a[..., :3] * A * m[..., None]
v = np.clip((o[..., 2] - 150) / 105, 0, 1)[..., None] * o; halo = np.stack([np.asarray(Image.fromarray(v[..., k].clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(W / 70)), np.float32) for k in range(3)], -1); o = o + halo * .28 * (douce((.5 - np.abs(x)) / .08) * douce(y / .05) * douce((1 - y) / .06))[..., None]
Image.fromarray(o.clip(0, 255).astype(np.uint8)).resize((L, round(L * H / W)), Image.LANCZOS).save(sys.argv[2], quality=90, subsampling=0)
