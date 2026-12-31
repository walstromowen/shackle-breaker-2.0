# tools/art/studioLogo.py: python3 tools/art/studioLogo.py   (from the repository root)
# The studio's monkey, cross-legged under his straw hat, meditating (frontend/src/assets/screens/studio_logo.png, shown by screens/boot/studioSplash.js) as a silhouette: two cells of 128 px, his shape in the dark,
# and black against the light that comes up behind him, with a thin line of it along his edge. The drawing he is cut from: tools/art/sources/studio_logo/monkey_meditating.png.
import numpy as np
from PIL import Image

C = 128
src = Image.open('tools/art/sources/studio_logo/monkey_meditating.png').convert('RGBA')
body = np.asarray(src)[..., 3] >= 128
assert body.shape == (C, C), body.shape
air = ~np.pad(body, 1)                                  # (what is outside the picture is air as well)
above, left, right = air[:-2, 1:-1], air[1:-1, :-2], air[1:-1, 2:]
edge = body & (above | left | right)
out = np.zeros((C, C * 2, 4), np.uint8)
out[:, :C][body] = (13, 12, 16, 255)
lit = out[:, C:]
lit[body] = (5, 4, 6, 255)
lit[edge] = (150, 92, 44, 255)
lit[body & above] = (222, 160, 84, 255)                 # brightest where he is topped by it
Image.fromarray(out).save('frontend/src/assets/screens/studio_logo.png', optimize=True)
