# Bob en 3D

Bob est construit par un programme, `bob.py`, dans Blender 5. La forme, la teinte et le sens de chaque poil viennent du dessin `dessin.webp`.

```bash
pip install bpy pillow scipy
```

Voir une pose (`repos`, `invite`, `rire`, `salut`, ou un visage : `dodo`, `surprise`, `clin`, `pense`) :

```bash
python bob.py rire essai.png
```

Refaire toutes les images de l'app et du site (environ six minutes) :

```bash
mkdir -p couches && python bob.py couches couches && python images.py couches
```

Refaire seulement les visages :

```bash
mkdir -p couches && python bob.py couches couches 1280 40 dodo,surprise,clin,pense && python images.py couches visages
```

Bob en guerrier, pour Working Bob (même corps, autres teintes, avec une armure), et sa scène à ouvrir dans Blender :

```bash
python guerrier.py guerrier.png 1400 40 guerrier.blend
```

Refaire ses images pour l'app et pour l'animation du site (environ vingt minutes) :

```bash
mkdir -p couches && python guerrier.py couches couches && python guerrier_images.py couches
```

Le katana qui tranche, sur la ligne « ce que fait l'IA » de Working Bob (`docs/img/katana.webp`, moins d'une minute) :

```bash
python katana.py couches katana.blend
```

L'armure posée par terre et le katana planté, en bas des mails de compte (`site/img/mail/armure.jpg`, dépôt `thanksbob-site`, environ une minute) :

```bash
python armure_au_sol.py armure.png 1560 56 armure.blend && python armure_fondre.py armure.png armure.jpg 500
```

Bob guerrier au combat, quand personne ne touche à Working Bob (`docs/img/combat.webm`, quatorze secondes en boucle, environ une heure ; interrompu, il reprend où il en était) :

```bash
python combat.py couches && python combat.py couches film
```

La même scène, à ouvrir dans Blender, sur une image (ici la 68) :

```bash
python combat.py couches 68 combat.blend
```

L'app anime ensuite ces couches avec la carte graphique : voir `docs/js/bob.js`. L'arrivée de l'armure sur le site est dans `site/guerrier.js`, dépôt `thanksbob-site`.
