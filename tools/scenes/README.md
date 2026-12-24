# Come nascono i fondali

I disegni originali (`art/level.png`, `art/level2.png`) restano intatti. Da loro due script ricavano
le scene in `art/scenes/`, poi `npm run art` le comprime per il sito.

```bash
pip install torch opencv-python-headless numpy pillow     # basta la CPU, circa mezz'ora

# pesi di Real-ESRGAN (xinntao, licenza BSD-3), non inclusi nel repository
mkdir -p /tmp/modelli && cd /tmp/modelli
curl -LO https://github.com/xinntao/Real-ESRGAN/releases/download/v0.1.0/RealESRGAN_x4plus.pth
curl -LO https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.2.4/RealESRGAN_x4plus_anime_6B.pth
cd -

python3 tools/scenes/compose.py /tmp/scene                 # ritaglia, separa il cielo, prolunga
python3 tools/scenes/upscale.py /tmp/scene /tmp/modelli    # ingrandisce; in coda si possono dare le aree: 1-1 2-3
npm run art                                                # comprime in project/assets/levels/
```

1. **compose.py** lavora alla risoluzione degli originali. Separa il cielo dal resto, completa le chiome
   tagliate dal bordo della riga, prolunga il suolo, dipinge i gradini. Usa solo pixel degli originali;
   il caso è fissato, quindi il risultato è sempre lo stesso.
2. **upscale.py** ingrandisce 4× con Real-ESRGAN e riduce a 1,75 pixel per pixel del disegno,
   cioè un pixel per pixel di canvas nel gioco.
