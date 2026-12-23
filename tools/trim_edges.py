#!/usr/bin/env python3
"""Trim thin frame lines / borders from painting images.
Usage: python3 tools/trim_edges.py [--apply] [files...]   (default: every image in art-collection.json)
For each side, looks at the outer 4% of rows/cols for a sharp colour step between neighbouring
lines (frame edge -> canvas) and crops just past it. Run on every newly added image."""
import json, sys
import numpy as np
from PIL import Image

def edge_cut(profile, limit, thr):
    """profile: mean colour per line from the outer edge inwards. Return how many lines to drop."""
    n = max(2, int(limit))
    p = profile[: n + 2]
    steps = np.abs(np.diff(p, axis=0)).max(1)[:n]
    # also compare each outer line with the line ~6 lines inside (catches soft frame edges)
    best = 0
    for i in range(n):
        if steps[i] > thr:
            best = i + 1
    return best

def plan(path, limit=0.04, thr=28):
    a = np.asarray(Image.open(path).convert('RGB')).astype(float)
    h, w = a.shape[:2]
    mx, my = int(w * .15), int(h * .15)
    top = edge_cut(a[:, mx:w - mx].mean(1), h * limit, thr)
    bot = edge_cut(a[::-1, mx:w - mx].mean(1), h * limit, thr)
    lef = edge_cut(a[my:h - my].mean(0), w * limit, thr)
    rig = edge_cut(a[my:h - my, ::-1].mean(0), w * limit, thr)
    pad = 2
    t, b, l, r = [(v + pad if v else 0) for v in (top, bot, lef, rig)]
    return (l, t, w - r, h - b), (w, h)

if __name__ == '__main__':
    apply = '--apply' in sys.argv
    files = [x for x in sys.argv[1:] if not x.startswith('--')]
    if not files:
        d = json.load(open('art-collection.json'))
        files = sorted({v['image'] for v in d['byKey'].values()})
    n = 0
    for f in files:
        box, (w, h) = plan(f)
        if box != (0, 0, w, h):
            n += 1
            print(f, box, (w, h))
            if apply:
                Image.open(f).convert('RGB').crop(box).save(f, 'WEBP', quality=88)
    print('changed', n)
