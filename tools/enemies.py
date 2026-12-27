"""Pixel art originale su griglia 56x56. Eseguire dalla radice con Pillow."""
from PIL import Image, ImageDraw, ImageOps
from pathlib import Path

INK = '#261831'
SKIN, LIGHT, SHADE = '#ef9056', '#ffcf86', '#b65740'
WHITE = '#fff3ce'
STATES = ['idle', 'breath', 'walk_1', 'walk_2', 'walk_3', 'walk_4', 'charge', 'impact', 'stun']


def pose(name, state):
    im = Image.new('RGBA', (56, 56))
    d = ImageDraw.Draw(im)
    suit = name == 'uomini_in_giacca'
    kid = name == 'ragazzini_bulli'
    dark, mid, bright = {
        'banditi': ('#822044', '#da3945', '#ff8050'),
        'uomini_in_giacca': ('#242344', '#374878', '#7088b3'),
        'ragazzini_bulli': ('#145453', '#139980', '#64e3a4')
    }[name]

    def box(rect, color, r=1, edge=INK):
        d.rounded_rectangle(rect, r, fill=color, outline=edge)

    def limb(a, b, color, width=6):
        for size, c in [(width+2, INK), (width, color)]:
            d.line([a, b], c, size)

    charge, hit, dizzy = state == 'charge', state == 'impact', state == 'stun'
    step = int(state[-1])-1 if state.startswith('walk') else -1
    x = 28 + 4*hit - 5*charge
    # Le scarpe si alternano fra appoggio e recupero.
    for side in (-1, 1):
        foot = 28 + side * ([9, 0, -9, 0][step] if step >= 0 else 6)
        y = 55 - 4*int((step == 1 and side == -1) or (step == 3 and side == 1))
        limb((28+side*4, 39), (foot, y-3), '#48416b', 7)
        box((foot-4,y-5,foot+6,y), '#713644', 2)
        d.line((foot-2,y-4,foot+2,y-4), '#ef965b')
        d.line((foot-3,y-1,foot+5,y-1), '#ffbd69')
    for side in (1,-1):
        fx, fy = x+side*12, 38 + 2*int(state=="breath")
        if step >= 0:
            fx -= side*[5,0,-5,0][step]
            fy -= abs(fx-x)//4
        if charge:
            fx, fy = x+side*12-5, 26 if side < 0 else 33
        if hit:
            fx, fy = (51,29) if side==1 else (15,36)
        if dizzy:
            fx,fy = x+side*14,20
        limb((x+side*6,30),(fx,fy),mid)
        box((fx-4,fy-3,fx+4,fy+4),SKIN,3)
        box((fx-2,fy-2,fx+2,fy+1),LIGHT,1,None)
    top = 23 + int(state=='breath')
    box((x-10,top,x+10,43),dark,6)
    box((x-7,top+1,x+9,40),mid,5,None)
    d.line((x+4,top+6,x+4,38),bright,2)
    box((x-9,39,x+9,42),INK)
    box((x+1,38,x+6,42),'#ffce49')
    if suit:
        # Spalle squadrate, revers, papillon e una riga di capelli impeccabile.
        box((x-11,top,x+11,43),dark,2)
        box((x-8,top+1,x+10,41),mid,2,None)
        d.polygon([(x-6,top),(x+10,top),(x+3,39)],WHITE,INK)
        for side in (-1,1):
            d.polygon([(x+2,29),(x+2+side*6,26),(x+2+side*6,32)],'#e04a35',INK)
        box((x+1,28,x+4,30),'#ffb135')
        d.line((x-9,30,x-9,38),bright)
        d.line((x+6,35,x+9,35),WHITE)
        d.point((x+3,40),'#ffbf50')
        box((x-9,3,x+11,25),SHADE,4)
        box((x-6,5,x+10,24),LIGHT,3,None)
        box((x-12,13,x-7,18),SKIN,2)
        box((x-11,1,x+12,8),'#492237',3)
        box((x-5,0,x+12,6),'#78363a',3)
        d.line((x,1,x+9,1),'#da7950')
        box((x-10,6,x-7,13),'#492237')
        for eye in (x-2,x+7):
            box((eye-4,10,eye+4,17),WHITE,3)
            if dizzy:
                d.arc((eye-2,12,eye+2,16),180,360,INK,2)
            else:
                d.line((eye+1,12,eye+1,15),INK,2)
            d.line((eye-3,8,eye+3,9),INK,2)
        box((x+1,16,x+6,19),SKIN,2)
        d.line((x,22,x+6,22),INK,2 if charge else 1)
        return im
    if kid:
        # Cappuccio largo, ricci ramati, lentiggini e sorriso di lato.
        box((x-12,25,x+12,34),dark,4)
        box((x-9,26,x+10,32),bright,3,None)
        box((x-9,36,x+9,42),dark,2)
        box((x-6,36,x+7,40),mid,2,None)
        for j in (-3,4):
            d.line((x+j,31,x+j,35),WHITE)
        box((x-13,5,x+14,29),SHADE,11)
        box((x-9,8,x+13,28),LIGHT,9,None)
        box((x-15,16,x-9,22),SKIN,3)
        for dx,dy in [(-12,8),(-8,3),(-3,6),(2,0),(8,4),(12,3)]:
            box((x+dx-4,dy,x+dx+4,dy+9),'#a83d23',4)
            box((x+dx-2,dy+1,x+dx+3,dy+5),'#f98331',2,None)
            d.line((x+dx-1,dy+2,x+dx+1,dy+2),'#ffdb61')
        for eye in (x-3,x+9):
            if dizzy or (charge and eye>x):
                d.line((eye-2,17,eye+2,17),INK,2)
            else:
                box((eye-2,15,eye+2,20),INK,2)
                d.point((eye,16),WHITE)
            for k in (-2,1):
                d.point((eye+k,22),SHADE)
        d.arc((x-1,19,x+8,26),5,160,INK,2)
        return im
    # Guance, orecchie e maschera prugna.
    box((x-12,5,x+13,27),SHADE,9)
    box((x-9,8,x+12,25),LIGHT,7,None)
    box((x-14,15,x-8,21),SKIN,3)
    box((x-9,12,x+13,20),'#492743',4)
    for eye in (x-2,x+8):
        if dizzy:
            for s in (-1,1):
                d.line((eye-2,16-2*s,eye+2,16+2*s),WHITE,2)
        else:
            box((eye-3,13,eye+3,18),WHITE,2,None)
            box((eye,14,eye+2,18),INK)
            d.point((eye,15),WHITE)
            d.line((eye-3,12,eye+3,10 if eye>x else 13),INK,2)
    box((x+2,18,x+6,20),SKIN,1,None)
    if dizzy or charge:
        box((x+2,22,x+5,25),INK)
    else:
        d.polygon([(x-3,21),(x+8,22),(x+5,25),(x,25)],INK)
        d.line((x,22,x+5,23),WHITE)
    box((x-12,0,x+11,10),dark,5)
    box((x-9,1,x+9,7),mid,4,None)
    d.line((x-5,2,x+5,2),bright)
    box((x-14,7,x+13,12),mid,2)
    d.line((x-10,8,x+10,8),bright)
    box((x-17,8,x-12,13),dark,2)
    d.polygon([(x-16,11),(x-22,17),(x-15,16),(x-13,12)],mid,INK)
    return im


def export(name):
    root = Path('art/character-sprites') / name
    root.mkdir(exist_ok=True)
    strip = Image.new('RGBA', (56*len(STATES),56))
    for i,state in enumerate(STATES):
        im = pose(name, state)
        assert im.getbbox()[1::2] == (0,56)
        strip.paste(im,(i*56,0))
        kind, _, n = state.partition('_')
        for direction, frame in [('right',im), ('left',ImageOps.mirror(im))]:
            frame.save(root / f'{kind}_{direction}{("_"+n) if n else ""}.png')
    for k in (1,4):
        strip.resize((strip.width*k,56*k),Image.Resampling.NEAREST).save(f'docs/playtest/v117/{name}-{k}.png')


for character in ('banditi', 'uomini_in_giacca', 'ragazzini_bulli'):
    export(character)
