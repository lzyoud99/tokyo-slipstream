import sys
from PIL import Image, ImageFilter, ImageChops
ref, render, out = sys.argv[1:4]
vs = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
a = Image.open(ref).convert('RGBA')
a = a.resize((a.width, round(a.height*vs)))
r = Image.open(render).convert('RGBA').crop((0,0,a.width,a.height))
# model silhouette edge in cyan over the photo; model at 45% opacity
alpha = r.split()[3]
edge = alpha.filter(ImageFilter.FIND_EDGES).point(lambda v: 255 if v>40 else 0)
blend = Image.alpha_composite(a, Image.merge('RGBA', (*r.split()[:3], alpha.point(lambda v: int(v*.45)))))
cyan = Image.new('RGBA', a.size, (0,255,255,255))
blend.paste(cyan, (0,0), edge)
blend = blend.resize((a.width*2, a.height*2))
blend.save(out)
