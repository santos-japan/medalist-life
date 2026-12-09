"""e2(1969〜1999年)の場面の絵を、古い雑誌の印刷のような色味にする。
使い方: python tools/age_e2.py 元の絵.png 出力先.webp [確認用.png] [黄ばみの強さ0〜1]
表彰台(podium)は 0.3 で使う(金・銀・銅の色の違いを残すため)。
2026-12-10 サトシさんの指示で、画質を粗く・色数を少なく・黄ばんだ色味にする。"""
import random, sys
from PIL import Image, ImageEnhance

def age(src, tint=1.0):
    # tint: 黄ばみの強さ(0〜1)。メダルの色の違いを残したい絵は弱める
    im = Image.open(src).convert('RGB').resize((1280, 720), Image.LANCZOS)
    im = im.resize((560, 315), Image.BILINEAR).resize((1280, 720), Image.BILINEAR)  # 画質を粗く
    im = ImageEnhance.Color(im).enhance(1 - 0.4 * tint)
    im = ImageEnhance.Contrast(im).enhance(0.88)
    r, g, b = im.split()   # 黄ばんだ印刷の色味
    k = lambda m, a: (lambda v: min(255, int(v * (1 - (1 - m) * tint) + a * tint)))
    r = r.point(k(0.93, 26)); g = g.point(k(0.88, 22)); b = b.point(k(0.72, 14))
    im = Image.merge('RGB', (r, g, b))
    im = im.quantize(colors=48, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG).convert('RGB')  # 色数を減らす
    rnd = random.Random(3); px = im.load(); W, H = im.size   # 粒子
    for y in range(H):
        for x in range(W):
            if rnd.random() < 0.35:
                d = rnd.randint(-18, 18); c = px[x, y]
                px[x, y] = tuple(max(0, min(255, v + d)) for v in c)
    return im

if __name__ == '__main__':
    tint = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
    im = age(sys.argv[1], tint)
    im.resize((720, 405), Image.LANCZOS).save(sys.argv[2], 'WEBP', quality=72)
    if len(sys.argv) > 3: im.save(sys.argv[3])   # 確認用の大きい絵
