"""Ingrandisce con Real-ESRGAN ciò che compose.py ha preparato e scrive art/scenes/.

  - RealESRGAN_x4plus per tutto; prima si scioglie la griglia dei pixel con una sfocatura di 1 px,
    altrimenti il modello la scambia per un dettaglio e la ridisegna a quadretti
  - RealESRGAN_x4plus_anime_6B solo dentro i cartelli: tiene le lettere più pulite
  - poi si riduce alla misura esatta dello schermo di gioco: 1,75 pixel per pixel del disegno
Uso: vedi tools/scenes/README.md
"""
import sys
import time
from pathlib import Path
import cv2
import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
VIEW = 1.75
SKY_ZOOM = 2.2      # il cielo lontano è più grande: è lo sfondo, scorre piano
SIGNS = {           # riquadri nella riga originale: x0, y0, x1, y1
    '1-1': [(200, 152, 277, 254)], '1-2': [(212, 110, 300, 242)], '1-3': [(190, 144, 314, 226)], '2-3': [(220, 104, 310, 174)],
}


class Dense(nn.Module):
    def __init__(self, nf=64, gc=32):
        super().__init__()
        for i in range(5):
            setattr(self, f'conv{i + 1}', nn.Conv2d(nf + i * gc, gc if i < 4 else nf, 3, 1, 1))
        self.act = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        parts = [x]
        for i in range(4):
            parts.append(self.act(getattr(self, f'conv{i + 1}')(torch.cat(parts, 1))))
        return self.conv5(torch.cat(parts, 1)) * 0.2 + x


class Block(nn.Module):
    def __init__(self):
        super().__init__()
        self.rdb1, self.rdb2, self.rdb3 = Dense(), Dense(), Dense()

    def forward(self, x):
        return self.rdb3(self.rdb2(self.rdb1(x))) * 0.2 + x


class RRDBNet(nn.Module):
    def __init__(self, blocks):
        super().__init__()
        self.conv_first = nn.Conv2d(3, 64, 3, 1, 1)
        self.body = nn.Sequential(*[Block() for _ in range(blocks)])
        for name in ('conv_body', 'conv_up1', 'conv_up2', 'conv_hr'):
            setattr(self, name, nn.Conv2d(64, 64, 3, 1, 1))
        self.conv_last = nn.Conv2d(64, 3, 3, 1, 1)
        self.act = nn.LeakyReLU(0.2, True)

    def forward(self, x):
        f = self.conv_first(x)
        f = f + self.conv_body(self.body(f))
        for up in (self.conv_up1, self.conv_up2):
            f = self.act(up(F.interpolate(f, scale_factor=2, mode='nearest')))
        return self.conv_last(self.act(self.conv_hr(f)))


def load(path, blocks):
    net = RRDBNet(blocks)
    net.load_state_dict(torch.load(path, map_location='cpu', weights_only=True)['params_ema'])
    return net.eval()


@torch.inference_mode()
def upscale(net, bgr, needed=None, tile=148, pad=14):
    """x4 a tasselli. Dove `needed` è zero (cielo trasparente) basta un ingrandimento semplice."""
    h, w = bgr.shape[:2]
    out = cv2.resize(bgr, (w * 4, h * 4), interpolation=cv2.INTER_CUBIC)
    x = torch.from_numpy(bgr[:, :, ::-1].astype(np.float32) / 255).permute(2, 0, 1)[None]
    x = F.pad(x, (pad,) * 4, mode='reflect')
    for y in range(0, h, tile):
        for c in range(0, w, tile):
            th, tw = min(tile, h - y), min(tile, w - c)
            if needed is not None and not needed[max(0, y - 4):y + th + 4, max(0, c - 4):c + tw + 4].any():
                continue
            r = net(x[:, :, y:y + th + 2 * pad, c:c + tw + 2 * pad])[0, :, pad * 4:(pad + th) * 4, pad * 4:(pad + tw) * 4]
            out[y * 4:(y + th) * 4, c * 4:(c + tw) * 4] = (r.clamp(0, 1) * 255).round().byte().permute(1, 2, 0).numpy()[:, :, ::-1]
    return out


def melt(image):
    return cv2.GaussianBlur(image, (0, 0), 1.0)


def scene(area, src, painter, letters):
    from compose import AREAS, H, MARGIN
    image = cv2.imread(str(src / f'scene-{area}.png'))
    alpha = cv2.imread(str(src / f'alpha-{area}.png'), 0)
    h, w = image.shape[:2]
    big = upscale(painter, melt(image), alpha)
    off = H - MARGIN - AREAS[area]['ground']
    for x0, y0, x1, y1 in SIGNS.get(area, []):
        y0, y1, m = y0 + off, y1 + off, 8
        part = upscale(letters, melt(image)[y0 - m:y1 + m, x0 - m:x1 + m]).astype(np.float32)
        mask = np.zeros(part.shape[:2], np.float32)
        mask[m * 4:-m * 4, m * 4:-m * 4] = 1
        mask = cv2.GaussianBlur(mask, (0, 0), 6)[:, :, None]
        area4 = big[(y0 - m) * 4:(y1 + m) * 4, (x0 - m) * 4:(x1 + m) * 4]
        area4[:] = (part * mask + area4 * (1 - mask)).astype(np.uint8)
    # bordo della sagoma liscio, un soffio all'interno per non portarsi dietro il vecchio cielo
    a = cv2.resize(cv2.GaussianBlur(alpha.astype(np.float32) / 255, (0, 0), 0.9), (w * 4, h * 4), interpolation=cv2.INTER_CUBIC)
    a = np.clip((a - 0.5) / 0.22, 0, 1)
    size = (round(w * VIEW), round(h * VIEW))
    a = cv2.resize(a, size, interpolation=cv2.INTER_AREA)
    rgb = cv2.resize(big, size, interpolation=cv2.INTER_AREA)
    return np.dstack([rgb[:, :, ::-1], (a * 255).round().astype(np.uint8)])


def sky(area, src, painter):
    image = cv2.imread(str(src / f'sky-{area}.png'))
    big = upscale(painter, cv2.GaussianBlur(image, (0, 0), 1.2))
    k = SKY_ZOOM * VIEW
    return cv2.resize(big, (round(image.shape[1] * k), round(image.shape[0] * k)), interpolation=cv2.INTER_AREA)[:, :, ::-1]


if __name__ == '__main__':
    src, models = Path(sys.argv[1]), Path(sys.argv[2])
    out = ROOT / 'art' / 'scenes'
    out.mkdir(exist_ok=True)
    painter = load(models / 'RealESRGAN_x4plus.pth', 23)
    letters = load(models / 'RealESRGAN_x4plus_anime_6B.pth', 6)
    only_skies = '--cieli' in sys.argv
    for area in [a for a in sys.argv[3:] if a[0] != '-'] or ['1-1', '1-2', '1-3', '2-1', '2-2', '2-3', '2-4']:
        start = time.time()
        if not only_skies:
            Image.fromarray(scene(area, src, painter, letters)).save(out / f'scene-{area}.webp', quality=96, method=6)
        Image.fromarray(np.ascontiguousarray(sky(area, src, painter))).save(out / f'sky-{area}.webp', quality=96, method=6)
        print(f'{area}: {time.time() - start:.0f} s', flush=True)
