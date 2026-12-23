# Battle backgrounds from a painted image (an image model's, 16:9), made to sit with the fighters: a battle draws its sprites at 2x, so the painting is
# brought to 960 x 540 art pixels, held to a small palette and set 2x larger (1920 x 1080, crisp), each of its pixels as big as one of theirs.
#   python3 tools/art/paintedBackgrounds.py <painting.png> <out.png> [colours, 96]
import sys
from PIL import Image

def fit(src, colours=96):
    im = Image.open(src).convert('RGB')
    w, h = im.size
    if w * 9 > h * 16: nw = h * 16 // 9; im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else: nh = w * 9 // 16; im = im.crop((0, h - nh, w, h))
    small = im.resize((960, 540), Image.BOX)
    small = small.quantize(colours, method=Image.Quantize.MEDIANCUT, kmeans=2, dither=Image.Dither.NONE)
    return small.resize((1920, 1080), Image.NEAREST)

if __name__ == '__main__':
    fit(sys.argv[1], int(sys.argv[3]) if len(sys.argv) > 3 else 96).save(sys.argv[2], optimize=True)
