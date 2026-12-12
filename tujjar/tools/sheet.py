import sys
from PIL import Image
out = sys.argv[1]; files = sys.argv[2:]
ims = [Image.open(f).convert('RGB') for f in files]
h = 1000
ims = [im.resize((round(im.width * h / im.height), h), Image.LANCZOS) for im in ims]
gap = 14
W = sum(i.width for i in ims) + gap * (len(ims) + 1)
sheet = Image.new('RGB', (W, h + 2 * gap), (120, 120, 120))
x = gap
for im in ims:
    sheet.paste(im, (x, gap)); x += im.width + gap
sheet.save(out)
print(out, sheet.size)
