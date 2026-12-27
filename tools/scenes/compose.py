"""Prepara i fondali alla risoluzione degli originali: ritaglia, separa il cielo, prolunga.

Legge solo art/level.png e art/level2.png. Ogni pixel aggiunto viene da lì:
  - chiome tagliate dal bordo della riga: completate con ciuffi presi dalla stessa chioma
  - suolo sotto la riga: pietre della stessa riga (o del muro dell'area 2-3), più scure
  - gradini: pietre di bordo e mattoni dell'area 1-2 o 2-3
  - cielo lontano: ritagli dei cieli del livello 1; per il livello 2 con i colori del livello 2
Il risultato passa a upscale.py. Uso: vedi tools/scenes/README.md
"""
import sys
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
W, H, MARGIN = 1536, 592, 62   # come SOURCE_WIDTH, SCENE_HEIGHT, GROUND_MARGIN in level-data.js
SKY_W, SKY_H = 385, 205

# riga nel disegno, suolo all'ingresso, chiome tagliate in alto
# (da, a, altezza della cupola, eventuale x da cui pescare i ciuffi)
AREAS = {
    '1-1': dict(file='level.png', y=0, h=341, ground=298, trees=[(94, 284, 88)], horizon=222),
    '1-2': dict(file='level.png', y=341, h=341, ground=284, trees=[(40, 266, 92), (1494, 1620, 52, 1468)], horizon=212),
    '1-3': dict(file='level.png', y=682, h=342, ground=293, trees=[(18, 221, 88)], horizon=214),
    '2-1': dict(file='level2.png', y=0, h=288, ground=265, trees=[(-20, 268, 96)], horizon=188),
    '2-2': dict(file='level2.png', y=291, h=236, ground=213, trees=[(274, 490, 88)], horizon=140),
    '2-3': dict(file='level2.png', y=531, h=234, ground=213, trees=[(22, 272, 92)], horizon=134),
    '2-4': dict(file='level2.png', y=769, h=255, ground=211, trees=[(116, 264, 60)], horizon=130),
}
# Cose che hanno i colori del cielo ma non lo sono: tetti, monete, bandiera
SOLID = {
    '1-1': [[(196, 145), (281, 145), (281, 264), (196, 264)], [(327, 153), (344, 137), (366, 152), (364, 185), (327, 185)],
            [(454, 173), (469, 160), (481, 166), (482, 160), (504, 143), (524, 155), (534, 147), (544, 158), (545, 118), (560, 101), (576, 118),
             (576, 153), (615, 153), (631, 170), (631, 176), (667, 190), (667, 215), (454, 215)]],
    '1-2': [[(220, 116), (246, 115), (248, 105), (262, 105), (264, 115), (292, 116), (301, 129), (292, 142), (220, 142), (209, 129)],
            [(214, 148), (290, 148), (299, 162), (290, 176), (214, 176)], [(214, 182), (290, 182), (296, 195), (290, 208), (214, 208)],
            [(220, 214), (284, 214), (292, 227), (284, 242), (220, 242)]],
    '1-3': [[(1351, 30), (1365, 30), (1365, 300), (1351, 300)], [(182, 130), (322, 130), (322, 235), (182, 235)], [(1390, 55), (1412, 55), (1416, 92), (1386, 92)]],
    '2-1': [[(391, 93), (399, 74), (430, 55), (487, 41), (487, 15), (513, 15), (513, 36), (548, 33), (595, 12), (640, 33), (683, 33), (683, 10),
             (709, 10), (709, 33), (751, 40), (751, 30), (795, 14), (834, 33), (834, 41), (924, 41), (924, 19), (948, 19), (948, 41), (970, 41),
             (999, 97), (986, 105), (986, 138), (970, 140), (970, 185), (410, 185), (410, 95)],
            [(1111, 161), (1161, 85), (1310, 98), (1317, 88), (1341, 88), (1341, 100), (1400, 98), (1440, 101), (1480, 104), (1536, 118), (1536, 180), (1111, 180)]],
    '2-2': [[(218, 128), (283, 92), (314, 104), (314, 94), (326, 94), (326, 110), (366, 128), (366, 160), (218, 160)],
            [(1037, 86), (1062, 43), (1109, 43), (1104, 33), (1120, 21), (1155, 23), (1160, 33), (1160, 43), (1163, 43), (1163, 25), (1191, 25),
             (1191, 43), (1262, 43), (1319, 80), (1317, 88), (1304, 90), (1304, 135), (1030, 135), (1050, 100)]],
    '2-3': [[(216, 94), (314, 94), (314, 180), (216, 180)], [(485, 105), (510, 63), (557, 64), (552, 53), (575, 42), (600, 42), (607, 53), (603, 64), (612, 64), (612, 48), (641, 48), (641, 64),
             (711, 64), (777, 105), (775, 114), (762, 115), (762, 150), (500, 150), (500, 110)]],
    '2-4': [[(344, 42), (384, 42), (384, 86), (344, 86)], [(430, 92), (453, 48), (508, 48), (503, 40), (520, 30), (548, 31), (571, 34), (571, 48), (641, 48), (683, 90), (681, 96), (672, 97),
             (672, 118), (440, 118)],
            [(1356, 94), (1385, 47), (1432, 47), (1432, 37), (1452, 37), (1452, 48), (1490, 49), (1480, 95), (1470, 110), (1368, 110)]],
}
DISCS = {
    '1-1': [(307, 209, 22), (405, 123, 15), (1404, 134, 15)],
    '2-1': [(182, 184, 18), (344, 74, 11), (365, 60, 11), (386, 74, 11)],
    '1-2': [(398, 115, 15)],
    '1-3': [(1358, 34, 11)],
    '2-2': [(474, 58, 13), (1488, 60, 13)],
    '2-3': [(355, 57, 13)],
}

# Creste nelle coordinate della riga, raccordate ai due lati delle file.
RIDGES = {
    '1-2': [(825, 194), (844, 190), (859, 189), (881, 183), (909, 176),
            (923, 180), (945, 188), (960, 189), (975, 186)],
    '1-3': [(954, 191), (970, 195), (990, 198), (1007, 195), (1020, 193),
            (1044, 189), (1058, 193), (1074, 191), (1096, 196), (1115, 198),
            (1138, 201), (1153, 202)],
    '2-2': [(554, 123), (572, 120), (587, 124), (598, 128), (606, 127),
            (620, 136), (640, 131), (652, 129), (670, 131), (694, 128),
            (706, 129), (728, 135)],
    '2-3': [(903, 105), (925, 105), (937, 102), (958, 107), (980, 112),
            (1000, 115), (1029, 111), (1059, 105), (1072, 104), (1082, 105),
            (1095, 102), (1105, 105), (1119, 105), (1138, 103)],
}

# Gradini dipinti dove il terreno sale: da x, a x, y in basso, y in alto, verso, larghezza di uno scalino
STAIRS = {
    '1-1': [(781, 853, 298, 251, 1, 18), (1239, 1275, 298, 264, -1, 12)],
    '1-2': [(1258, 1288, 278, 246, 1, 15), (1350, 1370, 245, 222, 1, 10)],
    '2-3': [(869, 965, 218, 147, 1, 16)],
}
# Ritagli per i cieli lontani: area del livello 1, x di partenza, specchiato
SKIES = {
    '1-1': ('1-1', 700, False), '1-2': ('1-3', 326, True), '1-3': ('1-3', 420, False),
    '2-1': ('1-3', 560, True), '2-2': ('1-1', 690, True), '2-3': ('1-1', 700, False), '2-4': ('1-3', 335, False),
}


# Quadratini fuori posto già nell'originale 2-2, coperti con la collina accanto: x, y, larghezza, altezza, x e y da cui copiare
PATCHES = {'2-2': [(642, 138, 18, 13, 702, 139), (684, 143, 18, 17, 702, 141), (800, 132, 21, 22, 744, 142)]}


def read_row(area):
    a = AREAS[area]
    row = cv2.imread(str(ROOT / 'art' / a['file']))[a['y']:a['y'] + a['h']].copy()
    for x, y, w, h, sx, sy in PATCHES.get(area, []):
        row[y:y + h, x:x + w] = row[sy:sy + h, sx:sx + w].copy()
    return row


def sky_mask(area, im, exclude=()):
    """Cielo: rosso dominante, saturo, luminoso quanto il cielo di quella riga. I monti sono più spenti."""
    h = im.shape[0]
    b, g, r = [im[:, :, i].astype(int) for i in range(3)]
    hsv = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)
    sat, val = hsv[:, :, 1], hsv[:, :, 2].astype(float)
    base = (r > g + 38) & (r > b + 12) & (sat > 90) & (val > 100)
    horizon = AREAS[area]['horizon']
    limit = np.full(h, 255.0)
    top = 0.0
    for y in range(min(h, horizon)):
        row = val[y][base[y]]
        if row.size > 60:
            top = max(top, np.percentile(row, 60))
        limit[y] = max(100, top - (52 if y < horizon * 0.6 else 40))
    m = (base & (val > limit[:, None])).astype(np.uint8)
    m[horizon:] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    for poly in SOLID.get(area, []):
        cv2.fillPoly(m, [np.array(poly, np.int32)], 0)
    for x, y, radius in [*DISCS.get(area, []), *exclude]:
        cv2.circle(m, (x, y), radius, 0, -1)
    # restano solo macchie grandi di cielo, e si chiudono i buchi piccoli dentro il cielo
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < 90:
            m[lab == i] = 0
    n, lab, st, _ = cv2.connectedComponentsWithStats(1 - m, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < 90:
            m[lab == i] = 1
    return m


def leaf_stamp(src, solid, cx, cy, rx, ry, rng):
    """Un ciuffo ovale dal bordo frastagliato come le foglie dipinte."""
    x0, x1, y0, y1 = cx - rx, cx + rx, cy - ry, cy + ry
    patch = src[y0:y1, x0:x1]
    yy, xx = np.mgrid[0:2 * ry, 0:2 * rx]
    d = np.hypot((xx - rx) / rx, (yy - ry) / ry)
    noise = cv2.resize(rng.random((max(2, ry * 2 // 5), max(2, rx * 2 // 5))).astype(np.float32), (2 * rx, 2 * ry), interpolation=cv2.INTER_NEAREST)
    noise = cv2.GaussianBlur(noise, (0, 0), 1.0)
    return patch, (d + (noise - 0.5) * 0.55 < 0.86) & (solid[y0:y1, x0:x1] > 0)


def crown(canvas, alpha, off, row, fg, tree, rng, light):
    """Completa una chioma tagliata: una cupola di ciuffi, dai più alti ai più bassi."""
    x0, x1, dome = tree[:3]
    h, w = row.shape[:2]
    cx, half = (x0 + x1) / 2, (x1 - x0) / 2
    g = row.astype(int)
    green = (fg > 0) & (g[:, :, 1] + 14 > g[:, :, 2])     # foglie, non rami
    green = cv2.erode(green.astype(np.uint8), np.ones((3, 3), np.uint8))
    lo, hi = (tree[3], w) if len(tree) > 3 else (max(0, x0 + 10), min(w, x1 - 10))
    luma = cv2.GaussianBlur(cv2.cvtColor(row, cv2.COLOR_BGR2GRAY), (0, 0), 6)
    dome += 14
    stamps = []
    for y in range(-dome + 18, 16, 12):
        t = max(0.0, -y / dome)
        reach = half * np.sqrt(max(0.0, 1 - min(1, t) ** 1.75))
        for x in np.arange(cx - reach + 20, cx + reach - 19, 21):
            stamps.append((y + rng.integers(-4, 5), x + rng.integers(-6, 7)))
    for y, x in sorted(stamps):
        rx, ry = int(rng.integers(25, 34)), int(rng.integers(18, 25))
        if h < 2 * ry or hi - lo < 2 * rx:
            continue
        # la luce viene da sinistra: a sinistra si pescano ciuffi chiari, a destra scuri
        side = np.clip((x - x0) / (x1 - x0), 0, 1)
        column = slice(int(np.clip(x - 30, lo, hi - 1)), int(np.clip(x + 30, lo + 1, hi)))
        tone = float(luma[2:70, column].mean())
        best = None
        for _ in range(90):
            sx, sy = int(rng.integers(lo + rx, hi - rx + 1)), int(rng.integers(ry, min(h - ry, 78)))
            cover = green[sy - ry:sy + ry, sx - rx:sx + rx].mean()
            if cover < (0.5 if len(tree) > 3 else 0.82):
                continue
            # stesso lato della chioma, e in cima un po' più di luce
            want = tone + 16 * max(0, -y / dome)
            score = abs(float(luma[sy, sx]) - want) + abs((sx - x0) / (x1 - x0) - side) * 30 + rng.random() * 14
            if best is None or score < best[0]:
                best = (score, sx, sy)
        if best is None:
            continue
        patch, keep = leaf_stamp(row, fg, best[1], best[2], rx, ry, rng)
        px, py = int(round(x)) - rx, int(round(y)) + off - ry
        X0, X1, Y0, Y1 = max(0, px), min(W, px + 2 * rx), max(0, py), min(H, py + 2 * ry)
        if X1 <= X0 or Y1 <= Y0:
            continue
        k = keep[Y0 - py:Y1 - py, X0 - px:X1 - px]
        p = patch[Y0 - py:Y1 - py, X0 - px:X1 - px].astype(np.float32)
        if light > 1:
            p = np.clip(p * (light - 0.3 * side * (light - 1)), 0, 255)
        # bordo inferiore in ombra, così i ciuffi si staccano l'uno dall'altro
        inner = cv2.erode(np.pad(k, 2).astype(np.uint8), np.ones((3, 3), np.uint8), iterations=1)[2:-2, 2:-2] > 0
        low = np.arange(Y0, Y1)[:, None] > py + ry
        p[~inner & low] *= 0.72
        region = canvas[Y0:Y1, X0:X1]
        region[k] = p[k]
        alpha[Y0:Y1, X0:X1][k] = 1


def stairs(canvas, alpha, off, spec, coping, brick):
    x0, x1, low, high, direction, width = spec
    n = round((x1 - x0) / width)
    for i in range(n):
        k = i if direction > 0 else n - 1 - i
        a, b = x0 + round(i * (x1 - x0) / n), x0 + round((i + 1) * (x1 - x0) / n)
        top = round(low + (high - low) * (k + 1) / (n + (0 if direction > 0 else 1))) + off
        base = low + off + 5
        w = b - a
        sx = 7 + (i * 31) % 90
        body = brick[:, (i * 47) % (brick.shape[1] - w):][:, :w]
        rows = np.arange(base - top) % brick.shape[0]
        canvas[top:base, a:b] = body[rows]
        ch = min(coping.shape[0], base - top)
        canvas[top:top + ch, a:b] = coping[:ch, sx:sx + w]
        canvas[top:base, a:a + 1] = (canvas[top:base, a:a + 1] * 0.4).astype(np.uint8)
        canvas[top:base, b - 1:b] = (canvas[top:base, b - 1:b] * 0.55).astype(np.uint8)
        alpha[top:base, a:b] = 1


def restore_ridge(area, row, sky):
    """Ricostruisce solo la fascia dei bonus. Il cielo vero viene dallo strato lontano."""
    if area not in RIDGES:
        return
    if area == '1-2':
        sky[133:177, 1099:1146] = 1  # stella interamente nel cielo
        row[133:177, 1099:1146] = row[133:177, 1040:1087]

    xs, ys = zip(*RIDGES[area])
    x = np.arange(xs[0], xs[-1]+1)
    ridge = np.rint(np.interp(x, xs, ys)).astype(int)
    cy = {'1-2': 210, '1-3': 184, '2-2': 110, '2-3': 87}[area]
    top = min(cy - 22, min(ys) - 4)
    bottom = max(cy+25, max(ys)+8)
    y = np.arange(top, bottom)[:, None]
    # Il cielo diventa trasparente. La tinta di appoggio protegge il bordo
    # dalla contaminazione gialla durante il filtro 4x.
    above = y < ridge
    sky[y, x] = above
    if area.startswith('1'):
        # Texture di pendii puliti in 1-3, mai oltre il bordo delle casse.
        donor = read_row('1-3')
        if area == '1-2':
            # La fila è sotto il crinale. Preleva un pendio intero
            # sotto la vetta di 1-3, senza includere le casse.
            rock = donor[186 + (y - ridge).clip(min=0)*2//3, 694-(x-xs[0])]
        else:
            rock = donor[y+1, 493+x-xs[0]]
        air = donor[np.minimum(y, 163), 493+x-xs[0]]
    else:
        # Gli ultimi pixel del bordo nascosto sono dipinti col pendio sottostante.
        rock = row[np.maximum(y, cy+18), x]
        air = row[cy-22, x]
    fill = np.where(above[:, :, None], air, rock)
    mix = np.minimum(np.minimum(x-xs[0], xs[-1]-x), cy+24-y)
    weight = np.clip(mix/6, 0, 1)[:, :, None]
    row[y, x] = np.rint(row[y, x]*(1-weight) + fill*weight)


def compose(area):
    a = AREAS[area]
    rng = np.random.default_rng(int(area.replace('-', '')) + 5)
    row = read_row(area)
    off = H - MARGIN - a['ground']         # dove cade la riga 0 del disegno nella scena
    row[:3] = row[3:4]                     # cornice grigia fra una riga e l'altra
    row[-4:] = row[-5:-4]
    sky = sky_mask(area, row)
    restore_ridge(area, row, sky)
    fg = 1 - sky
    canvas = np.zeros((H, W, 3), np.uint8)
    alpha = np.zeros((H, W), np.uint8)
    # sopra la riga: solo un colore di appoggio per i bordi, sarà trasparente
    edge = np.median(row[4][sky[4] > 0], axis=0) if (sky[4] > 0).any() else np.array([100, 55, 135])
    canvas[:off] = edge
    canvas[off:off + a['h']] = row
    alpha[off:off + a['h']] = fg
    for tree in a['trees']:
        crown(canvas, alpha, off, row, fg, tree, rng, 1.35 if area.startswith('1') else 1.12)

    # foglie rimaste sospese in aria
    n, lab, st, _ = cv2.connectedComponentsWithStats(alpha, connectivity=4)
    for i in range(1, n):
        if st[i, 4] < 70:
            alpha[lab == i] = 0

    # sotto la riga: altro suolo
    below = H - off - a['h']
    wall = read_row('2-3')[166:222, 970:1536]
    if area.startswith('1') or area == '2-4':
        ext = row[-5 - below:-5][::-1]
    else:
        tile = np.hstack([wall, wall[:, ::-1], wall, wall[:, ::-1]])[:, 130:130 + W]
        ext = (tile[:below] * 0.72).astype(np.uint8)
    canvas[H - below:] = ext
    alpha[H - below:] = 1
    join = H - below
    canvas[join - 2:join + 2] = cv2.GaussianBlur(canvas[join - 6:join + 6], (0, 0), 1.2)[4:8]

    bricks = read_row('1-2')[262:334, 1292:1532] if area.startswith('1') else wall
    coping = read_row('1-2')[246:258, 1290:1530] if area.startswith('1') else read_row('2-3')[147:158, 970:1530]
    for spec in STAIRS.get(area, []):
        stairs(canvas, alpha, off, spec, coping, bricks)

    shade = np.ones(H, np.float32)
    shade[H - 46:] = np.linspace(1, 0.5, 46)
    canvas = (canvas * shade[:, None, None]).astype(np.uint8)
    return canvas, alpha


def far_sky(area):
    src, x, flip = SKIES[area]
    row = read_row(src)[3:3 + SKY_H, x:x + SKY_W].copy()
    if flip:
        row = row[:, ::-1].copy()
    if area.startswith('2'):
        # stessa pittura, colori del cielo del livello 2 (medie e contrasto per fascia d'altezza)
        ref = read_row('2-2')
        # Il campione cromatico proviene dalla riga originale. Le monete
        # non devono contribuire alla media dei quattro cieli del livello.
        m = sky_mask('2-2', ref, exclude=[(x, 110, 17) for x in (575, 620, 664, 709)]) > 0
        lab, target = cv2.cvtColor(row, cv2.COLOR_BGR2LAB).astype(np.float32), cv2.cvtColor(ref, cv2.COLOR_BGR2LAB).astype(np.float32)
        stats = []
        for y0 in range(4, 126, 12):
            px = target[y0:y0 + 12][m[y0:y0 + 12]]
            stats.append(px.mean(0) if len(px) > 50 else stats[-1])
        stats = np.array(stats)
        ys = np.linspace(0, len(stats) - 1, SKY_H)
        want = np.stack([np.interp(ys, range(len(stats)), stats[:, c]) for c in range(3)], 1)
        have = np.stack([np.interp(range(SKY_H), range(0, SKY_H, 12), [lab[y:y + 12, :, c].mean() for y in range(0, SKY_H, 12)]) for c in range(3)], 1)
        lab += (cv2.GaussianBlur(want, (1, 0 or 31), 8) - cv2.GaussianBlur(have, (1, 31), 8))[:, None, :].astype(np.float32) * 0.85
        row = cv2.cvtColor(np.clip(lab, 0, 255).astype(np.uint8), cv2.COLOR_LAB2BGR)
    # in alto il tramonto si fa sera
    dusk = np.interp(np.arange(SKY_H), [0, 70], [0.72, 1])[:, None, None]
    row = np.clip(row * dusk, 0, 255).astype(np.uint8)
    # qualche riga in più in basso, dove la scena potrebbe lasciare uno spiraglio
    return np.vstack([row, cv2.GaussianBlur(row[-14:][::-1], (0, 0), 3)])


if __name__ == '__main__':
    out = Path(sys.argv[1])
    out.mkdir(parents=True, exist_ok=True)
    for area in AREAS:
        image, alpha = compose(area)
        cv2.imwrite(str(out / f'scene-{area}.png'), image)
        cv2.imwrite(str(out / f'alpha-{area}.png'), alpha * 255)
        cv2.imwrite(str(out / f'sky-{area}.png'), far_sky(area))
