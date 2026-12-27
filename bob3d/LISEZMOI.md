# Bob en 3D

Bob est construit par un programme, `bob.py`, dans Blender 5. La forme, la teinte et le sens de chaque poil viennent du dessin `dessin.webp`.

```bash
pip install bpy pillow
```

Voir une pose (`repos`, `invite`, `rire` ou `salut`) :

```bash
python bob.py rire essai.png
```

Refaire toutes les images de l'app et du site (environ six minutes) :

```bash
mkdir -p couches && python bob.py couches couches && python images.py couches
```

L'app anime ensuite ces couches avec la carte graphique : voir `docs/js/bob.js`.
