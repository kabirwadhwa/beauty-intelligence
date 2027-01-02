#!/usr/bin/env python3
"""Writes the made-up data of public/demo-tool/data. Nothing here comes from a real retailer: names and figures are drawn
from the seed below. Run: python3 tools/demo/generate.py"""
import json, math, random
from collections import defaultdict
from datetime import date, timedelta
from pathlib import Path

R = random.Random(20261220)
OUT = Path(__file__).resolve().parents[2] / 'public/demo-tool/data'
OUT.mkdir(parents=True, exist_ok=True)
iso = lambda d: d.isoformat()
D = date.fromisoformat
def write(name, x): (OUT / f'{name}.json').write_text(json.dumps(x, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
def split(total, weights):
    """Whole numbers in these proportions that add up to the total."""
    total = round(total); s = sum(weights) or 1; raw = [total * w / s for w in weights]; out = [math.floor(x) for x in raw]
    for i in sorted(range(len(raw)), key=lambda i: out[i] - raw[i])[:total - sum(out)]: out[i] += 1
    return out
noise = lambda s: math.exp(R.gauss(0, s))

# ------------------------------------------------------------------ the chain
STORES = list(range(101, 185))
CATS = ['FRAGRANCE', 'SKINCARE', 'MAKEUP', 'BODY', 'HAIR', 'SPA', 'SUN', 'ACCESSORIES', 'HYGIENE']
# name, share of sales, growth, e-shop share, supplier, categories it sells
BRANDS = [
 ('VELMORA', 9.4, 1.07, .17, 'Velmora Group', 'FMB'), ('ORVELLE', 8.6, .94, .13, 'Maison Orvelle', 'FSMB'), ('LUNORIE', 7.1, 1.12, .19, 'Velmora Group', 'FS'),
 ('KESTRINE', 6.3, 1.01, .15, 'Kestrine Parfums', 'FB'), ('TESSALINE', 5.6, 1.16, .22, 'Tessaline Skin', 'S'), ('HALVANE', 5.2, .97, .12, 'Halvane & Co', 'FB'),
 ('MAISON TAVARY', 4.8, 1.03, .10, 'Maison Tavary', 'F'), ('SAUVANE', 4.4, .91, .14, 'Kestrine Parfums', 'FSB'), ('DOVRANE', 3.9, 1.05, .16, 'Dovrane Beauty', 'MS'),
 ('SOLENZA', 3.6, 1.09, .18, 'Dovrane Beauty', 'MU'), ('ISAROU', 3.3, 1.22, .27, 'Isarou Labs', 'S'), ('QUILLAINE', 3.0, .98, .11, 'Halvane & Co', 'F'),
 ('BRUMELLE', 2.7, 1.04, .15, 'Brumelle', 'FB'), ('ROSEMARCH', 2.5, .88, .13, 'Maison Orvelle', 'SU'), ('CALYSTRE', 2.3, 1.06, .20, 'Calystre', 'SH'),
 ('ONDELUNE', 2.1, 1.10, .17, 'Brumelle', 'F'), ('NOVARIEL', 1.9, 1.02, .21, 'Dovrane Beauty', 'M'), ('PELLORINE', 1.8, .95, .14, 'Tessaline Skin', 'SB'),
 ('ZERAPHINE', 1.6, 1.18, .25, 'Isarou Labs', 'MH'), ('COBALT NINE', 1.5, 1.08, .19, 'Cobalt Nine', 'F'), ('MIRVANE', 1.3, .93, .12, 'Calystre', 'H'),
 ('ARDOLIE', 1.2, 1.01, .16, 'Ardolie', 'BA'), ('TILLEUL NORD', 1.1, 1.13, .23, 'Ardolie', 'BG'), ('HOUSE BRAND', 5.1, 1.08, .09, 'Own brand', 'SMBGA'), ('OTHER BRANDS', 9.7, 1.00, .14, None, '')]
LET = {'F': 'FRAGRANCE', 'S': 'SKINCARE', 'M': 'MAKEUP', 'B': 'BODY', 'H': 'HAIR', 'U': 'SUN', 'A': 'ACCESSORIES', 'G': 'HYGIENE'}
BK = [b[0] for b in BRANDS]

# ------------------------------------------------------------------ weeks
W0 = D('2024-12-30'); N = 103
weeks = []
for i in range(N):
    d = W0 + timedelta(7 * i); y, w, _ = (d + timedelta(3)).isocalendar()
    weeks.append({'w': f'{y}-W{w:02d}', 'd0': iso(d), 'd1': iso(d + timedelta(6)), 'promo_only': False})
SHAPE = {1: 1.0, 2: 1.06, 3: .98, 4: .93, 5: .9, 6: .97, 7: 1.24, 8: .92, 9: .9, 10: .94, 11: .93, 12: .92, 13: .96, 14: .99, 15: 1.02, 16: .96, 17: .93, 18: .95, 19: 1.0, 20: 1.07, 21: 1.3, 22: 1.38,
 23: 1.02, 24: 1.12, 25: 1.06, 26: 1.04, 27: 1.02, 28: .95, 29: .89, 30: .86, 31: .84, 32: .8, 33: .78, 34: .83, 35: .88, 36: .95, 37: .97, 38: .98, 39: 1.01, 40: 1.04, 41: 1.05, 42: 1.04, 43: 1.03, 44: 1.07, 45: 1.1,
 46: 1.16, 47: 1.42, 48: 1.86, 49: 1.63, 50: 1.98, 51: 2.56, 52: 2.2}
size = {s: math.exp(R.gauss(0, .42)) for s in STORES}; grow = {s: R.gauss(1.0, .075) for s in STORES}
for s, g in ((119, .80), (146, .83), (163, .81), (172, 1.24), (108, 1.21)): grow[s] = g
OPENED, CLOSED, WORKS = {184: 61}, {151: 70}, {127: range(99, 103)}   # opened in spring 2026, closed in summer, refitting since late November
ch = {m: [[], []] for m in ('net', 'gross', 'disc', 'tickets', 'stores', 'card')}
cat = {m: [[] for _ in CATS] for m in ('net', 'gross', 'disc')}; br = {m: [[] for _ in BRANDS] for m in ('net', 'gross', 'disc', 'eshop')}; st = {m: [[] for _ in STORES] for m in ('net', 'tickets')}
daily, products_net = [], []
drift = [0.0] * len(BRANDS)
for i, w in enumerate(weeks):
    y26 = w['w'] >= '2026'; n = int(w['w'][6:]); xmas = n >= 47
    base = 2_060_000 * SHAPE[n] * noise(.018) * (1.017 + R.gauss(0, .016) if y26 else 1)
    web = 2_060_000 * .152 * SHAPE[n] ** 1.07 * noise(.03) * (1.082 + R.gauss(0, .02) if y26 else 1)
    if w['w'] in ('2026-W32', '2026-W33'): base *= .93
    depth = {7: .245, 21: .25, 22: .26, 47: .29, 48: .335, 49: .27, 50: .262, 51: .238, 52: .2, 2: .3, 3: .29, 4: .27, 26: .28, 27: .28, 28: .26}.get(n, .214) + R.gauss(0, .007) - (.011 if y26 else 0)
    sn, en = round(base), round(web)
    on = [0 if (s in OPENED and i < OPENED[s]) or (s in CLOSED and i >= CLOSED[s]) else 1 for s in STORES]
    sw = [o * size[s] * (grow[s] if y26 else 1) * noise(.055) * (.42 if i in WORKS.get(s, ()) else 1) for s, o in zip(STORES, on)]
    sv = split(sn, sw); tk = [round(v / (51.5 * noise(.05) * (1.16 if xmas else 1))) if v else 0 for v in sv]
    for k, v in enumerate(sv): st['net'][k].append(v or None); st['tickets'][k].append(tk[k] or None)
    for k, (v, t, dp, cd) in enumerate(((sn, sum(tk), depth, .826 if y26 else .808), (en, round(en / (61 * (1.1 if xmas else 1) * noise(.02))), depth + .03, .97))):
        g = round(v / (1 - dp)); ch['net'][k].append(v); ch['gross'][k].append(g); ch['disc'][k].append(v - g); ch['tickets'][k].append(t); ch['card'][k].append(round(t * (cd + R.gauss(0, .004) - (.03 if xmas and not k else 0)))); ch['stores'][k].append(sum(on) if not k else 1)
    prod = round((sn + en) * (.987 if not xmas else .968)); gross = round(prod / (1 - depth - .004)); products_net.append((prod, gross))   # the rest is gift cards
    cwt = [.455 + (.1 if xmas else 0) + (.03 if n in (7, 21, 22) else 0), .242 - (.045 if xmas else 0), .121 - (.02 if xmas else 0), .052, .034, .031 * (1.13 if y26 else 1) - (.006 if xmas else 0), .05 if 22 <= n <= 33 else .008, .022, .013]
    cv = split(prod, [x * noise(.02) for x in cwt]); cg = split(gross, [v / (1 - depth * R.uniform(.9, 1.1)) for v in cv])
    for k in range(len(CATS)): cg[k] = max(cg[k], cv[k]); cat['net'][k].append(cv[k]); cat['gross'][k].append(cg[k]); cat['disc'][k].append(cv[k] - cg[k])
    for k in range(len(BRANDS)): drift[k] = drift[k] * .8 + R.gauss(0, .035)
    bv = split(prod, [b[1] * (1 + (b[2] - 1) * min(1, (i - 40) / 40) if i > 40 else 1) * math.exp(drift[k]) * (1.22 if 'F' in b[5] and xmas else 1) for k, b in enumerate(BRANDS)])
    bg = split(gross, [v / (1 - depth * R.uniform(.82, 1.18)) for v in bv]); be = split(en * .98, [v * b[3] * noise(.05) for v, b in zip(bv, BRANDS)])
    for k in range(len(BRANDS)): bg[k] = max(bg[k], bv[k]); br['net'][k].append(bv[k]); br['gross'][k].append(bg[k]); br['disc'][k].append(bv[k] - bg[k]); br['eshop'][k].append(be[k])
    dw = [.13, .135, .145, .14, .175, .225, .05 if not xmas else .125]; ew = [.15, .145, .14, .14, .135, .135, .155]
    ds, de = split(sn, [x * noise(.05) for x in dw]), split(en, [x * noise(.06) for x in ew]); tt = ch['tickets'][0][-1] + ch['tickets'][1][-1]; dt = split(tt, [a + b for a, b in zip(ds, de)]); gg = ch['gross'][0][-1] + ch['gross'][1][-1]; dg = split(gg, [a + b for a, b in zip(ds, de)])
    for k in range(7): v = ds[k] + de[k]; daily.append([iso(W0 + timedelta(7 * i + k)), v, de[k], dt[k], dg[k], v - dg[k], round(v * .71), round(dt[k] * .66)])
L = N - 1; LY = L - 52; year = range(L - 51, L + 1)
bnet = lambda k, rng: sum(br['net'][k][i] for i in rng)

# ------------------------------------------------------------------ products
FRA = ['NUIT CLAIRE', 'SEL DE LUNE', 'JARDIN NORD', 'VENT TIEDE', "BOIS D'ENCRE", 'RIVE DOUCE', 'LUNE BASSE', 'FEU PALE', 'TERRE HAUTE', 'IRIS BRUT', 'CUIR LENT', 'MATIN GRIS', 'SOIE CRUE', 'PLEIN LARGE', 'MIDI MOINS UNE', 'POUDRE FINE', 'MIEL AMER', 'NACRE SEPT', 'GRAND CALME', 'PAPIER BLEU', 'SABLE ROUGE', 'ORAGE SEC', 'VELOURS NEUF', 'HUIT HEURES', 'CARTE BLANCHE NO 3', 'LIN SAUVAGE', 'PREMIER GEL', 'QUAI DES BRUMES 12']
SKI = [('CALM SERUM 30ML', 30, 46, 'FACE'), ('HYDRA VEIL CREAM 50ML', 50, 39, 'FACE'), ('LIFT CREAM 50ML', 50, 72, 'FACE'), ('CLEANSING BALM 100ML', 100, 28, 'FACE'), ('EYE GEL 15ML', 15, 34, 'FACE'), ('CLEAR TONER 200ML', 200, 24, 'FACE'), ('BARRIER MILK 200ML', 200, 27, 'BODYCARE'), ('NIGHT OIL 30ML', 30, 58, 'FACE'), ('MINERAL MASK 75ML', 75, 31, 'FACE'), ('FIRM BODY CREAM 200ML', 200, 42, 'BODYCARE')]
MAK = [('SKIN TINT 30ML 120', 30, 37, 'COMPLEXION'), ('SOFT LIPSTICK 04 BRICK', None, 29, 'LIPS'), ('LASH CURL MASCARA BLACK', None, 27, 'EYES'), ('BROW PENCIL TAUPE', None, 21, 'EYES'), ('CREAM BLUSH ROSE', None, 32, 'COMPLEXION'), ('EYE PALETTE DUSK', None, 48, 'EYES'), ('LIP OIL 01 CLEAR', None, 24, 'LIPS'), ('LOOSE POWDER 02', None, 36, 'COMPLEXION'), ('CONCEALER 03', None, 26, 'COMPLEXION'), ('NAIL COLOUR 11 PLUM', None, 13, 'NAILS')]
OTH = {'BODY': [('BODY MILK 200ML', 200, 26, 'BODYCARE'), ('SHOWER OIL 250ML', 250, 19, 'BODYCARE'), ('HAND CREAM 75ML', 75, 14, 'BODYCARE'), ('BODY SCRUB 200ML', 200, 23, 'BODYCARE')], 'HAIR': [('REPAIR SHAMPOO 250ML', 250, 21, 'HAIR'), ('SCALP SERUM 50ML', 50, 38, 'HAIR'), ('DAILY CONDITIONER 200ML', 200, 22, 'HAIR'), ('HAIR MASK 200ML', 200, 31, 'HAIR')],
 'SUN': [('SUN MILK SPF50 150ML', 150, 29, 'SUN'), ('FACE SUN FLUID SPF50 50ML', 50, 33, 'SUN'), ('AFTER SUN 200ML', 200, 22, 'SUN')], 'ACCESSORIES': [('TRAVEL POUCH', None, 18, 'ACCESSORIES'), ('MAKE-UP BRUSH SET', None, 34, 'ACCESSORIES'), ('SATIN HEADBAND', None, 9, 'ACCESSORIES')], 'HYGIENE': [('DEODORANT 75ML', 75, 15, 'HYGIENE'), ('SOFT SOAP 300ML', 300, 11, 'HYGIENE')]}
COUNT = {'FRAGRANCE': 11, 'SKINCARE': 9, 'MAKEUP': 9, 'BODY': 4, 'HAIR': 4, 'SUN': 3, 'ACCESSORIES': 3, 'HYGIENE': 2}
REBUY = {'FACE': (62, 96), 'BODYCARE': (70, 110), 'FRAGRANCE': (138, 210), 'HAIR': (52, 84), 'COMPLEXION': (98, 140), 'EYES': (88, 126), 'LIPS': (104, 150), 'SUN': (40, 300), 'HYGIENE': (48, 72), 'NAILS': (120, 170), 'ACCESSORIES': (150, 240)}
AGAIN = {'FACE': (.14, .34), 'BODYCARE': (.1, .22), 'FRAGRANCE': (.05, .15), 'HAIR': (.17, .31), 'COMPLEXION': (.12, .25), 'EYES': (.1, .21), 'LIPS': (.06, .16), 'SUN': (.04, .09), 'HYGIENE': (.15, .26), 'NAILS': (.05, .1), 'ACCESSORIES': (.01, .04)}
def ean():
    s = '29' + ''.join(str(R.randrange(10)) for _ in range(10)); return s + str(-sum(int(c) * (3 if i % 2 else 1) for i, c in enumerate(s)) % 10)   # 20–29: reserved for shops' own use
CW = dict(FRAGRANCE=1.5, SKINCARE=.85, MAKEUP=.6, BODY=.25, HAIR=.5, SUN=.25, ACCESSORIES=.15, HYGIENE=.12)
fl = iter(FRA * 3); P = []; seen = {}
for k, b in enumerate(BRANDS[:-1]):
    items = []
    for c in b[5]:
        c = LET[c]
        if c == 'FRAGRANCE':
            for line in [next(fl) for _ in range(2 if b[1] > 3 else 1)]:
                top = R.uniform(1, 2.2) * (1.5 if line == FRA[0] else 1)
                for z, pr, f, tag in ((30, 52, 'FRAGRANCE', 'EDP 30ML'), (50, 78, 'FRAGRANCE', 'EDP 50ML'), (100, 109, 'FRAGRANCE', 'EDP 100ML'), (100, 86, 'FRAGRANCE', 'EDT 100ML'), (50, 84, 'GIFTSET', 'GIFT SET EDP 50ML + MILK 75ML')):
                    items.append([f'{line} {tag}', c, f, line, z, pr * R.uniform(.82, 1.28), CW[c] * top * {30: .8, 50: 1.3, 100: 1}[z] * (.27 if f == 'GIFTSET' else 1) * noise(.3)])
        else:
            pool = {'SKINCARE': SKI, 'MAKEUP': MAK}.get(c) or OTH[c]
            for nm, z, pr, f in R.sample(pool, min(len(pool), COUNT[c])): items.append([nm, c, f, None, z, pr * R.uniform(.72, 1.45) * (.55 if b[0] == 'HOUSE BRAND' else 1), CW[c] * (pr / 40) ** .8 * noise(.6)])
            if c == 'SKINCARE' and b[1] > 2: items.append(['GIFT SET SKIN RITUAL 3 PIECES', c, 'GIFTSET', None, None, R.uniform(49, 89), .3 * noise(.3)])
    ws = [x[6] for x in items]; nets = split(bnet(k, year) * .9, ws)
    for x, net in zip(items, nets):
        nm, c, f, line, z, pr, _ = x; p = round(pr); d = round(R.uniform(.14, .31), 2); u = max(12, round(net / (p * (1 - d)))); ag = None if f == 'GIFTSET' else round(R.uniform(*AGAIN[f]), 3); rd = None if f == 'GIFTSET' else round(R.uniform(*REBUY[f]))
        star = nm.startswith('CALM SERUM') and b[0] == 'TESSALINE'
        if star: ag, rd = .37, 71
        by = round(u / (1.12 + (ag or 0) * 1.5)); r = {'id': f'P{10000 + len(P) * 7 + 13}', 'e': ean(), 'n': nm, 'b': b[0], 'x': c, 'f': f, 's': f, 'l': line, 'g': None, 'z': z, 'p': p, 'o': round(p * 1.12) if R.random() < .07 else None, 'sp': None, 'np': None, 'net': net, 'u': u, 'w': round(min(.6, b[3] * noise(.35)), 2), 'd': d, 'by': by, 'nw': round(R.uniform(.12, .46), 2), 'ag': ag, 'rd': rd, 'ly': round(R.uniform(.18, .46), 2)}
        if b[0] != 'HOUSE BRAND' and R.random() < .62:
            q = R.random(); m = (R.uniform(.9, .965), R.uniform(.9, .97)) if q < .09 else (R.uniform(1.03, 1.1), R.uniform(1.0, 1.08)) if q < .42 else (1, 1) if q < .7 else (R.uniform(.97, 1.04), R.uniform(.97, 1.04)); s = {}
            for key, f2, mm in (('s', 'sp', m[0]), ('n', 'np', m[1])):
                if R.random() < .88: r[f2] = round(p * mm) if mm != 1 else p; s[key] = [r[f2], R.choice(['', '', '', '20% off two products', 'Gift with purchase', 'Members only: 10% off']), R.choice(['2026-12-15', '2026-12-16', '2026-12-17']), None, True]
            if s: seen[r['e']] = s
        P.append(r)
cols = ['id', 'e', 'n', 'b', 'x', 'f', 's', 'l', 'g', 'z', 'p', 'o', 'sp', 'np', 'net', 'u', 'w', 'd', 'by', 'nw', 'ag', 'rd', 'ly']
def pack(rows, cols, dims):
    dv = {d: sorted({r[d] for r in rows}, key=lambda x: (x is None, str(x))) for d in dims}; ix = {d: {v: i for i, v in enumerate(l)} for d, l in dv.items()}
    return {'cols': cols, 'dims': dv, 'rows': [[ix[c][r[c]] if c in dv else r[c] for c in cols] for r in rows]}
med = lambda f: round(sorted(r['rd'] for r in P if r['f'] == f and r['rd'])[sum(1 for r in P if r['f'] == f and r['rd']) // 2])
FAM = [(c, f) for c, f in (('SKINCARE', 'FACE'), ('SKINCARE', 'BODYCARE'), ('FRAGRANCE', 'FRAGRANCE'), ('BODY', 'BODYCARE'), ('MAKEUP', 'COMPLEXION'), ('MAKEUP', 'EYES'), ('MAKEUP', 'LIPS'), ('HAIR', 'HAIR'), ('HYGIENE', 'HYGIENE'))]
P.sort(key=lambda r: -r['net']); tot = sum(products_net[i][0] for i in year)
write('products', {'from_': weeks[L - 51]['d0'], 'to': weeks[L]['d1'], **pack(P, cols, ['b', 'x', 'f', 's', 'l', 'g']), 'total': {'n': len(P), 'net': tot, 'net_ean': sum(r['net'] for r in P)}, 'family': [[c, f, med(f) + (6 if (c, f) == ('BODY', 'BODYCARE') else 0), max(15, 3 * sum(1 for r in P if r['x'] == c and r['f'] == f))] for c, f in FAM], 'seen': seen})
write('usage_rules', [dict(axe=c, famille=f, days_per_unit_size=None, min_days=None, max_days=None, fixed_days=None) for c, f in FAM])

# best sellers and offers of each week
SET = {n: w for n, w in zip(range(42, 53), (.2, .3, .5, .9, 1.4, 2.6, 4.2, 4.6, 6.4, 8.2, 6.2))}; setsum = sum(SET.values())
def prod_week(r, i):
    n = int(weeks[i]['w'][6:]); v = r['net'] * (SET.get(n, 0) / setsum if r['f'] == 'GIFTSET' else products_net[i][0] / tot * (.86 if n >= 47 else 1.02))
    if r['x'] == 'SUN': v *= 2.6 if 22 <= n <= 33 else .4
    return v * (1 if i > LY else .96)
best, offers, sets = {}, {}, {}
OFFER = ['25% off one product', 'Members: 20% from €60', 'Two for one on make-up', 'Gift with €75 of fragrance', '10% e-shop code', 'Skincare: third at half price', 'Spa treatment + serum', 'Birthday voucher', 'Gift set −20%', 'Free delivery from €40', 'Gold and Platinum evening', 'Second fragrance −30%']
SEASON = {2: 'Winter sale', 3: 'Winter sale', 4: 'Winter sale', 7: 'Valentine duo −25%', 21: 'Mother’s Day −25%', 22: 'Mother’s Day −25%', 26: 'Summer sale', 27: 'Summer sale', 28: 'Summer sale', 47: 'Black week −30%', 48: 'Black Friday −35%', 49: 'Cyber Monday −30%', 50: 'Christmas −25%', 51: 'Christmas −25%', 52: 'Last-minute gift cards +10%'}
for i, w in enumerate(weeks):
    v = [(round(prod_week(r, i) * noise(.28)), r) for r in P]; n = int(w['w'][6:])
    sets[i] = (sum(a for a, r in v if r['f'] == 'GIFTSET'), sum(round(a / (r['p'] * (1 - r['d']))) for a, r in v if r['f'] == 'GIFTSET'))
    v.sort(key=lambda x: -x[0]); best[w['w']] = [[r['n'], r['b'], max(1, round(a / (r['p'] * (1 - r['d'])))), a] for a, r in v[:15]]
    names = ([SEASON[n]] if n in SEASON else []) + R.sample(OFFER, 9); dd = -(ch['disc'][0][i] + ch['disc'][1][i]); dv = split(dd * .9, [(3.4 if k == 0 else 1.9 / (k + 1)) * noise(.2) for k in range(len(names))]); T = ch['tickets'][0][i] + ch['tickets'][1][i]
    offers[w['w']] = sorted([[a, min(round(T * .5), max(30, round(b / R.uniform(13, 21)))), -b] for a, b in zip(names, dv)], key=lambda r: r[2])
blank = {'weeks': [], 'channel': {'keys': ['Stores', 'E-shop'], **{m: [[], []] for m in ch}}, 'category': {'keys': [], 'net': [], 'gross': [], 'disc': []}, 'brand': {'keys': [], 'net': [], 'gross': [], 'disc': [], 'eshop': []}, 'store': {'keys': [], 'net': [], 'tickets': []}}
write('weeks', {'weeks': weeks, 'channel': {'keys': ['Stores', 'E-shop'], **ch}, 'category': {'keys': CATS, **cat}, 'brand': {'keys': BK, **br}, 'store': {'keys': [str(s) for s in STORES], **st}, 'like': blank, 'daily': {'cols': ['d', 'net', 'eshop', 'tickets', 'gross', 'disc', 'pnet', 'ptickets'], 'rows': daily}, 'promos': offers, 'products': best})

# ------------------------------------------------------------------ contact lists
AS = {'second_visit': (41300, {'NEW': .62, 'ONE-OFFS': .38}), 'christmas_comeback': (56800, {'ONE-OFFS': .41, 'REGULAR': .3, 'LAPSED': .2, 'LOYAL': .06, 'VIP': .03}), 'replenish': (27400, {'REGULAR': .43, 'LOYAL': .33, 'VIP': .24}), 'win_back': (63900, {'LAPSED': .46, 'INACTIVE': .4, 'REGULAR': .14})}
QUAL = {'VIP': (.52, .27, .15, .06), 'LOYAL': (.3, .33, .25, .12), 'REGULAR': (.13, .24, .36, .27), 'NEW': (.06, .15, .32, .47), 'ONE-OFFS': (.02, .07, .24, .67), 'LAPSED': (.02, .08, .2, .7), 'INACTIVE': (.003, .02, .11, .867)}
EUR = {1: 15.2, 2: 6.9, 3: 3.1, 4: 1.05}; BOOST = {'second_visit': 1.02, 'christmas_comeback': 1.12, 'replenish': 1.3, 'win_back': .74}
cube, lists = [], []
bw = [(b[0], LET[c], b[1] * CW[LET[c]]) for b in BRANDS[:-1] for c in b[5]]
for a, (n, segs) in AS.items():
    for s, sh in segs.items():
        for q, m in zip((1, 2, 3, 4), split(n * sh, QUAL[s])):
            for c, mc in zip(('store', 'e-shop'), split(m, (.84, .16))):
                out, hold, go = split(mc, (.078, .0925, .8295))
                for r, t, k, top in ((0, 0, out, 5), (1, 0, hold, 6), (1, 1, go, 34)):
                    if not k: continue
                    pick = R.sample(bw, min(len(bw), max(1, min(top, k // 6 + 1)))); cnt = split(k, [x[2] * noise(.3) for x in pick]); e = split(k * EUR[q] * BOOST[a] * noise(.05), [v * R.uniform(.85, 1.15) for v in cnt])
                    for (b, x, _), v, ee in zip(pick, cnt, e):
                        if v: cube.append(dict(a=a, s=s, b=b, x=x, c=c, t=t, r=r, q=q, n=v, v=0, e=ee))
                    if c == 'store' and r and t:
                        live = [z for z in STORES if z not in CLOSED]; cnt = split(k, [size[z] * noise(.25) for z in live]); es = split(sum(e), [v * noise(.1) for v in cnt])
                        lists += [dict(st=z, a=a, s=s, q=q, n=v, e=ee) for z, v, ee in zip(live, cnt, es) if v]
write('audience_cube', pack(cube, ['a', 's', 'b', 'x', 'c', 't', 'r', 'q', 'n', 'v', 'e'], ['a', 's', 'b', 'x', 'c'])); write('audience_stores', pack(lists, ['st', 'a', 's', 'q', 'n', 'e'], ['st', 'a', 's']))

# ------------------------------------------------------------------ last Christmas, followed through the year
VAL = {'axe': ['Fragrance', 'Skincare', 'Make-up', 'Other', 'Haircare'], 'brand': ['Other brands', 'VELMORA', 'ORVELLE', 'LUNORIE', 'KESTRINE', 'TESSALINE', 'HALVANE', 'MAISON TAVARY', 'SAUVANE'], 'ch': ['Store only', 'E-shop only', 'Store + e-shop'], 'seg': ['VIP & loyal', 'Regular', 'One-off & new', 'Lapsed', 'Not in CRM'], 'promo': ['Full price', 'Some promo', 'Deal-driven'], 'gift': ['Own use', 'Gift sets'], 'freq': ['1 visit', '2 visits', '3+ visits'], 'val': ['Under €50', '€50–150', '€150–400', '€400+']}
BASE = {'axe': (52, 24, 13, 7, 4), 'brand': (39, 12, 10, 9, 8, 7, 6, 5, 4), 'ch': (84, 11, 5), 'seg': (17, 29, 33, 12, 9), 'promo': (35, 42, 23), 'gift': (74, 26), 'freq': (66, 21, 13), 'val': (38, 41, 18, 3)}
PER = {'One-visit shoppers': (35, .36, dict(gift=(1, 0), freq=(1, 0, 0), ch=(88, 12, 0), seg=(4, 20, 52, 13, 11), val=(52, 40, 8, 0))), 'Christmas gifters': (17, .31, dict(gift=(0, 1), freq=(1, 0, 0), ch=(88, 12, 0), axe=(78, 14, 4, 4, 0), val=(22, 62, 16, 0))), 'Deal hunters': (13, .47, dict(promo=(0, 0, 1), val=(35, 48, 17, 0), freq=(62, 25, 13))), 'Everyday regulars': (13, .68, dict(freq=(0, 68, 32), seg=(28, 51, 13, 6, 2), val=(18, 54, 28, 0), ch=(91, 9, 0))),
 'Skincare ritualists': (8, .64, dict(axe=(0, 1, 0, 0, 0), freq=(38, 36, 26), seg=(34, 38, 16, 8, 4), brand=(38, 3, 10, 10, 0, 31, 0, 0, 8))), 'Big-basket regulars': (3, .87, dict(val=(0, 0, 0, 1), freq=(0, 37, 63), seg=(74, 20, 3, 2, 1), ch=(81, 2, 17))), 'Brand devotees': (7, .55, dict(brand=(8, 21, 17, 15, 11, 12, 7, 6, 3), freq=(42, 34, 24))), 'Omnichannel regulars': (4, .76, dict(ch=(0, 0, 1), freq=(0, 52, 48), seg=(39, 38, 14, 5, 4)))}
SPEND = {'Under €50': 31, '€50–150': 88, '€150–400': 226, '€400+': 561}; dims = ['persona', *VAL]; agg = defaultdict(lambda: [0, 0, 0, 0])
season = range(40, 52); cardsale = sum(ch['net'][k][i] * ch['card'][k][i] / ch['tickets'][k][i] for i in season for k in (0, 1)); arch = []
for p, (w, rate, own) in PER.items():
    for _ in range(95):
        v = {d: R.choices(VAL[d], own.get(d, BASE[d]))[0] for d in VAL}
        if v['freq'] == '3+ visits' and v['val'] == 'Under €50': v['val'] = '€50–150'
        arch.append((p, v, w / 95 * R.uniform(.3, 1.7), min(.95, rate * {'1 visit': .95, '2 visits': 1.05, '3+ visits': 1.2}[v['freq']] * (.93 if v['gift'] == 'Gift sets' else 1) * noise(.07)), SPEND[v['val']] * R.uniform(.86, 1.14)))
aw = sum(a[2] for a in arch); total = cardsale / (sum(a[2] * a[4] for a in arch) / aw)
for p, v, w, rate, sp in arch:
    n = round(total * w / aw); b = round(n * rate); vis = {'1 visit': 1, '2 visits': 2, '3+ visits': 3.7}[v['freq']]
    for back, m in ((1, b), (0, n - b)):
        if m: x = agg[(p, *v.values(), back)]; x[0] += m; x[1] += round(m * sp); x[2] += round(m * sp * R.uniform(.9, 1.3)) if back else 0; x[3] += round(m * vis)
vals = {'persona': list(PER), **VAL}; jr = [dict(zip([*dims, 'back'], k), n=v[0], net25=v[1], net26=v[2], tickets=v[3]) for k, v in agg.items()]
write('journey', {'dims': dims, 'label': {'persona': 'Behaviour', 'axe': 'Category', 'brand': 'Brand', 'ch': 'Channel', 'seg': 'Segment', 'promo': 'Price', 'gift': 'For whom', 'freq': 'Visits', 'val': 'Spend'}, 'values': vals, 'cols': [*dims, 'back', 'n', 'net25', 'net26', 'tickets'],
 'rows': [[vals[d].index(r[d]) for d in dims] + [r['back'], r['n'], r['net25'], r['net26'], r['tickets']] for r in jr], 'window': {'base_from': '2025-10-06', 'base_to': '2025-12-28', 'back_from': '2025-12-29', 'back_to': '2026-11-29'}})

# ------------------------------------------------------------------ CRM campaigns
crm = []; THEME = {'New fragrances of the month': ['Six new scents, one afternoon', 'Which one is yours?'], 'Your skincare routine': ['Three steps, five minutes', 'What your skin asks for now'], 'Make-up: two for one': ['Take two, pay for one', 'Only until Sunday'], 'Members: 20% from €60': ['20% off, for members', 'Your members’ week starts today'], 'Spa: a treatment on us': ['Half an hour, just for you', 'Your treatment is waiting'], 'Running low?': ['Time for a refill', 'Nearly empty?'],
 'Weekend at your store': ['See you on Saturday?', 'Your store has something for you'], 'Double points': ['Points count twice until Sunday', 'Twice the points'], 'Best sellers': ['What everyone is buying', 'The ten you love most'], 'Gift ideas under €40': ['Small price, big smile', 'Gifts they will keep'], 'Back in stock': ['It is back', 'You asked, it is here'], 'Sun care': ['Before you pack', 'SPF 50, every day'],
 'Black Friday': ['It starts now', 'Last hours', 'Up to 35% off'], 'Christmas gifts': ['Their gift, in two minutes', 'Still time to order', 'Gift sets are here'], 'Mother’s Day': ['For her, by Sunday', 'A gift she will use'], 'Valentine’s Day': ['Say it with a scent', 'In time for the 14th']}
ANY = list(THEME)[:11]
for y in (2025, 2026):
    for c, n, vol, per in (('email', 74 if y == 2025 else 86, 150_000, 43), ('sms', 27 if y == 2025 else 30, 62_000, 188), ('whatsapp', 0 if y == 2025 else 11, 9_000, 262)):
        for j in range(n):
            d = date(y, 1, 8) + timedelta(round((j + R.random() * .8) * (340 if y == 2026 else 350) / n)); m = d.month; hot = 1.7 if m in (11, 12) else 1.25 if m in (2, 5) else 1; kind = R.random(); gold = c == 'email' and kind < .14; store = c == 'email' and .14 <= kind < .34
            sent = round(vol * noise(.35) * (.12 if gold else .5 if store else 1) * (1.12 if y == 2026 else 1)); dlv = round(sent * R.uniform(.965, .992)); k = per * hot * noise(.24) * (4.1 if gold else 1.5 if store else .85) * (.16 if c == 'email' and not gold and not store and R.random() < .17 else 1) * (1.06 if y == 2026 else 1)
            th = 'Black Friday' if m == 11 and d.day > 19 else 'Christmas gifts' if m == 12 else 'Mother’s Day' if m == 5 and d.day > 12 else 'Valentine’s Day' if m == 2 and d.day < 15 else 'Sun care' if m in (6, 7) and R.random() < .3 else R.choice(ANY)
            crm.append({'ch': c, 'name': f"{'Gold & Platinum: ' if gold else 'Store offer: ' if store else ''}{th}", 'subject': R.choice(THEME[th]) if c == 'email' else None, 'd': iso(d), 'sent': sent, 'dlv': dlv, 'opens': round(dlv * R.uniform(.19, .31) * (1.6 if gold else 1)) if c != 'sms' else None, 'clk': round(dlv * {'email': R.uniform(.005, .012), 'sms': R.uniform(.017, .03), 'whatsapp': R.uniform(.035, .06)}[c]), 'conv': round(sent / 1000 * k / 71), 'rev': round(sent / 1000 * k), 'unsub': None, '_g': 'Gold & Platinum emails' if gold else 'Store-offer emails' if store else 'Mass emails' if c == 'email' else 'SMS' if c == 'sms' else None})
crm.sort(key=lambda r: r['d'], reverse=True)
for i, r in enumerate(crm): r['id'] = f'C{len(crm) - i + 100}'
def group(rows, key, ms):
    o = defaultdict(lambda: defaultdict(float))
    for r in rows:
        for m in ms: o[key(r)][m] += r[m] or 0
        o[key(r)]['n'] += 1
    return o
years = [{'ch': k[0], 'y': k[1], 'n': int(v['n']), 'sent': v['sent'], 'dlv': v['dlv'], 'rev': v['rev']} for k, v in group(crm, lambda r: (r['ch'], int(r['d'][:4])), ['sent', 'dlv', 'rev']).items()]
months = [{'ch': k[0], 'm': k[1], 'sent': v['sent'], 'rev': v['rev']} for k, v in group(crm, lambda r: (r['ch'], r['d'][:7]), ['sent', 'rev']).items()]
write('media', {'daily': [], 'campaigns': [], 'files': [], 'crm': [{k: v for k, v in r.items() if k != '_g'} for r in crm], 'crm_years': years, 'crm_monthly': months, 'crm_tests': 47})
cg = group([r for r in crm if r['d'] >= '2026' and r['_g']], lambda r: r['_g'], ['rev', 'dlv'])

# ------------------------------------------------------------------ website: sees about two thirds of e-shop sales
SEEN = .664; day = {r[0]: r for r in daily}; ga = {}
for d, r in day.items():
    y26 = d >= '2025-12-29'; rev = round(r[2] * SEEN * noise(.02)); tx = round(rev / (62.4 * noise(.03))); ga[d] = (round(tx / ((.0247 if y26 else .0236) * (1.28 if d[5:7] in ('11', '12') else 1) * noise(.035))), tx, rev)
days = [iso(D('2026-11-01') + timedelta(k)) for k in range(48)]; lyd = [iso(D(d) - timedelta(364)) for d in days]
wd = [dict(d=d, s=ga[d][0], s_ly=ga[l][0], tx=ga[d][1], tx_ly=ga[l][1], rev=ga[d][2], rev_ly=ga[l][2]) for d, l in zip(days, lyd)]; S = {k: sum(r[k] for r in wd) for k in ('s', 's_ly', 'tx', 'tx_ly', 'rev', 'rev_ly')}
CHN = [('Paid search', .262, .31, 1.28, .93), ('CRM', .139, .123, 1.5, 1.0), ('Direct', .158, .16, 1.0, 1.0), ('Organic search', .187, .182, 1.02, 1.0), ('Affiliation', .061, .058, 1.45, 1.0), ('Paid social', .104, .083, .46, 1.0), ('Referral', .031, .034, 1.1, 1.0), ('Organic social', .034, .031, .5, 1.0), ('Unassigned', .015, .021, .4, 1.0)]
s1, s0 = split(S['s'], [c[1] for c in CHN]), split(S['s_ly'], [c[2] for c in CHN]); t1, t0 = split(S['tx'], [a * c[3] * c[4] for a, c in zip(s1, CHN)]), split(S['tx_ly'], [a * c[3] for a, c in zip(s0, CHN)]); r1, r0 = split(S['rev'], [a * noise(.02) for a in t1]), split(S['rev_ly'], [a * noise(.02) for a in t0])
channels = [dict(ch=c[0], s=a, s_ly=b, tx=x, tx_ly=y, rev=u, rev_ly=v) for c, a, b, x, y, u, v in zip(CHN, s1, s0, t1, t0, r1, r0)]
mon = defaultdict(lambda: [0, 0, 0])
for d, v in ga.items():
    if '2025-01' <= d[:7] and d <= '2026-12-18':
        for k in range(3): mon[d[:7]][k] += v[k]
wb = []; top = [b for b in BRANDS[:-1]]; rv, rl = split(S['rev'] * .9, [b[1] * b[3] * b[2] for b in top]), split(S['rev_ly'] * .9, [b[1] * b[3] for b in top])
for b, v, l in zip(top, rv, rl): k = R.uniform(.9, 1.25) * (2.3 if b[0] == 'SAUVANE' else 1); wb.append(dict(b=b[0], v=round(v / .76 * k), u=round(v / R.uniform(38, 61)), rev=v, v_ly=round(l / .75 * k * R.uniform(.94, 1.1)), rev_ly=l))
DEV = [('mobile', 'new visitor', .43, .55, .031), ('mobile', 'returning visitor', .28, 1.25, .058), ('desktop', 'new visitor', .13, .9, .052), ('desktop', 'returning visitor', .12, 2.3, .094), ('tablet', 'returning visitor', .04, 1.3, .06)]
ds, dt = split(S['s'], [x[2] for x in DEV]), split(S['tx'], [x[2] * x[3] for x in DEV]); dr = split(S['rev'], [a * (1.12 if x[0] == 'desktop' else 1) for a, x in zip(dt, DEV)])
CITY = ['Paris', 'Lyon', 'Lille', 'Nantes', 'Bordeaux', 'Toulouse', 'Strasbourg', 'Rennes', 'Nice', 'Dijon', 'Angers', 'Metz']; cs = split(S['s'] * .47, [1 / (k + 1.6) * noise(.1) for k in range(12)])
late = [r for r in crm if r['d'] >= '2026-11-01' and r['ch'] in ('email', 'sms')]; wc = []
for r in late: c = R.uniform(3.2, 6.6); g = round(r['rev'] / c); wc.append(dict(name=r['name'], s=round(r['clk'] * R.uniform(.72, .9)), tx=round(g / 63), rev=g, ins_rev=r['rev'], ins_d=r['d'], ch=r['ch']))
wc += [dict(name=n, s=s, tx=round(v / 61), rev=v, ins_rev=None, ins_d=None, ch=c) for n, s, v, c in (('Welcome series', 7340, 15870, 'trigger'), ('Cart reminder', 9180, 31460, 'trigger'), ('Price drop on a favourite', 4260, 9730, 'push'), ('Back in stock alert', 2890, 7510, 'push'))]
write('web', {'source': 'demo', 'as_of': '2026-12-18', 'window': {'ty': [days[0], days[-1]], 'ly': [lyd[0], lyd[-1]], 'ly_rule': 'same weekday last year'}, 'monthly': [dict(m=m, s=v[0], tx=v[1], rev=v[2]) for m, v in sorted(mon.items())], 'daily': wd, 'channels': channels, 'devices': [dict(dev=x[0], vis=x[1], s=a, atc=round(a * x[4]), tx=b, rev=c) for x, a, b, c in zip(DEV, ds, dt, dr)], 'cities': [dict(city=c, s=s, tx=round(s * .029 * noise(.08)), rev=round(s * .029 * 62 * noise(.1))) for c, s in zip(CITY, cs)], 'brands': wb, 'campaigns': wc})

# ------------------------------------------------------------------ Meta Ads
CAMP = [('Spring fragrance days', 'promo', '04-06', '04-26', 11800, 7.9, None), ('Mother’s Day', 'promo', '05-04', '05-31', 21400, 9.6, None), ('Launch: Velmora Nuit Claire', 'launch', '05-18', '06-14', 16200, 2.1, None), ('Summer sale', 'promo', '06-24', '07-19', 14900, 8.3, None), ('Sun care', 'promo', '07-20', '08-16', 6900, 5.2, None), ('Back to school skincare', 'promo', '08-24', '09-20', 9700, 6.7, 1.31),
 ('Launch: Isarou Night Oil', 'launch', '09-14', '10-11', 12600, 3.0, .34), ('Two for one on make-up', 'promo', '09-28', '10-25', 10900, 8.8, 1.74), ('Launch: Solenza Eye Palette', 'launch', '10-19', '11-08', 9400, 1.7, .21), ('Members week', 'promo', '11-02', '11-15', 8600, 9.1, 2.06), ('Black Friday', 'promo', '11-16', '11-30', 27800, 12.4, 2.92), ('Christmas gifts', 'promo', '12-01', '12-18', 24300, 10.7, 2.38)]
BLIND = [iso(D('2026-08-05') + timedelta(k)) for k in range(6)]; dd = defaultdict(lambda: defaultdict(int)); camps, adl = [], []
for n, kind, a, b, sp, roas, g in CAMP:
    a, b = D(f'2026-{a}'), D(f'2026-{b}'); ds = [iso(a + timedelta(k)) for k in range((b - a).days + 1)]; sp = round(sp * noise(.06)); clk = round(sp / R.uniform(.19, .31)); val = round(sp * roas); gr = round(sp * (g if g else roas * .14)); ses = round(clk * R.uniform(.55, .71))
    for d, x, c in zip(ds, split(sp, [noise(.15) for _ in ds]), split(clk, [1] * len(ds))): dd[d]['spend'] += x; dd[d]['clk'] += c; dd[d]['launch'] += x if kind == 'launch' else 0
    for d, v in zip(ds, split(val, [0 if d in BLIND else noise(.2) for d in ds])): dd[d]['val'] += v
    for d, v in zip(ds, split(gr, [noise(.2) for _ in ds])): dd[d]['ga_rev'] += v
    camps.append(dict(n=n, kind=kind, d0=ds[0], d1=ds[-1], spend=sp, clk=clk, val=val, ga_ses=ses, ga_rev=gr)); q = 4 if sp > 15000 else 3
    for f, s, c, v, gg, ss in zip(R.sample(['video', 'image', 'carousel', 'collection'], q), split(sp, [R.uniform(.5, 1.6) for _ in range(q)]), split(clk, [R.uniform(.6, 1.4) for _ in range(q)]), split(val, [R.uniform(.5, 1.5) for _ in range(q)]), split(gr, [R.uniform(.5, 1.5) for _ in range(q)]), split(ses, [1] * q)):
        slug = n.replace('Launch: ', '').replace('’', '').lower().replace(' ', '-'); adl.append(dict(n=f'2026_{f}_{slug}_{a:%m%d}-{b:%m%d}', fmt=f.capitalize(), kind=kind, spend=s, clk=c, val=v, ga_ses=ss, ga_rev=gg))
dl = [dict(d=iso(D('2026-04-06') + timedelta(k))) for k in range(257)]
for r in dl: r.update({k: dd[r['d']][k] for k in ('spend', 'launch', 'clk', 'val', 'ga_rev')})
add = lambda rows, ks: {k: sum(r[k] for r in rows) for k in ks}; KS = ('spend', 'launch', 'clk', 'val', 'ga_rev'); CF = '2026-08-24'; promo = add([c for c in camps if c['kind'] == 'promo'], ('spend', 'val'))
PL = [('instagram', 'feed', .2, 1.02), ('instagram', 'instagram_stories', .22, 1.18), ('instagram', 'instagram_reels', .2, .94), ('facebook', 'feed', .19, 1.21), ('facebook', 'facebook_reels', .09, .72), ('facebook', 'facebook_stories', .06, .88), ('facebook', 'instream_video', .04, .41)]
ps = split(promo['spend'], [p[2] for p in PL]); pv = split(promo['val'], [a * p[3] for a, p in zip(ps, PL)])
LA = [('Velmora Nuit Claire', 0), ('Isarou Night Oil', 1), ('Solenza Eye Palette', 2)]; lc = [c for c in camps if c['kind'] == 'launch']; TL = [(71300, 9800, 64900), (28400, 11700, 42600), (19700, 4300, 26800)]
write('ads', {'account': 'Demo ad account', 'from': dl[0]['d'], 'to': dl[-1]['d'], 'compare_from': CF, 'total': add(dl, KS), 'compare': add([r for r in dl if r['d'] >= CF], KS), 'blind': {'days': BLIND, 'spend': sum(dd[d]['spend'] for d in BLIND)}, 'daily': dl,
 'months': [dict(m=f'2026-{m:02d}', **add([r for r in dl if r['d'][5:7] == f'{m:02d}'], KS)) for m in range(4, 13)], 'campaigns': camps[::-1], 'ads': adl[::-1], 'placements': [dict(p=p[0], pos=p[1], kind='promo', spend=a, val=v) for p, a, v in zip(PL, ps, pv)],
 'launches': [dict(n=n, what='Launch', spend_in_tills=c['spend'], spend=c['spend'], val=c['val'], ga_rev=c['ga_rev'], till=dict(stores=s, eshop=e, expected=x, extra=s + e - x)) for (n, _), c, (s, e, x) in zip(LA, lc, TL)]})

# ------------------------------------------------------------------ control room
def cw(i, ago):
    prod, gross = products_net[i]; y26 = i > LY; ht = round(prod / 1.2); return dict(ago=ago, net=prod, spa=cat['net'][5][i], spa_tickets=round(cat['net'][5][i] / (47.5 * noise(.01))), own=br['net'][BK.index('HOUSE BRAND')][i], ret=round(prod * (.0188 if y26 else .0204) * noise(.05)), gross=gross, disc=gross - prod, ht=ht, cost=round(ht * (.604 if y26 else .611) * noise(.006)))
sup = defaultdict(lambda: [0, 0])
for k, b in enumerate(BRANDS):
    if b[4] and b[0] != 'HOUSE BRAND': sup[b[4]][0] += br['net'][k][L]; sup[b[4]][1] += br['net'][k][LY]
cardsh = lambda i: round(sum(ch['card'][k][i] for k in (0, 1)) / sum(ch['tickets'][k][i] for k in (0, 1)), 4)
stop = [r for r in P if r['f'] in ('FACE', 'COMPLEXION', 'HAIR') and 60_000 < r['net'] < 160_000][:3]
write('company', {'end': weeks[L]['d1'], 'start': weeks[L]['d0'], 'weeks': [cw(L - a, a) for a in range(11, -1, -1)], 'last_year': cw(LY, 52), 'last_year_complete': True, 'card': cardsh(L), 'card_ly': cardsh(LY), 'suppliers': [dict(supplier=s, net=v[0], ly=v[1]) for s, v in sorted(sup.items(), key=lambda x: -x[1][0])[:12]],
 'stopped': [dict(name=r['n'], brand=r['b'], ref=r['id'], st=a, st4=b, u=c, u4=d) for r, (a, b, c, d) in zip(stop, ((9, 47, 11, 74), (13, 52, 17, 68), (6, 31, 8, 43)))], 'xmas': {'ty': dict(zip(('net', 'units'), sets[L])), 'ly': dict(zip(('net', 'units'), sets[LY]))}, 'spa': {'clients': 19460, 'away': 7840, 'reach': 6910}})

# ------------------------------------------------------------------ findings on customers
def q4(f): rows = [r for r in jr if f(r)]; n = sum(r['n'] for r in rows); return n, sum(r['n'] for r in rows if r['back']), sum(r['net26'] for r in rows)
G = {'1 visit': lambda r: r['freq'] == '1 visit', '2 visits': lambda r: r['freq'] == '2 visits', '3+ visits': lambda r: r['freq'] == '3+ visits', 'Own use, 1 visit': lambda r: r['freq'] == '1 visit' and r['gift'] == 'Own use', 'Gift sets, 1 visit': lambda r: r['freq'] == '1 visit' and r['gift'] == 'Gift sets'}
qa = q4(lambda r: True); one = q4(G['1 visit']); c26 = sum(ch['net'][k][i] * ch['card'][k][i] / ch['tickets'][k][i] for i in range(52, N) for k in (0, 1))
avg = (64, 131, 205, 282, 496); shn = (.566, .206, .101, .055, .072); cust = round(c26 / sum(a * b for a, b in zip(avg, shn))); dn = split(cust, shn)
om = split(cust, (.061, .842, .097)); oa = (381, 0, 121); store_avg = (c26 - om[0] * 381 - om[2] * 121) / om[1]; inst = split(om[0] + om[1], (.041, .959)); tcs = om[0] * 381 + om[1] * store_avg - om[0] * 60; ia = 417
lift = sorted([(round(R.gauss(0, .049), 4), s) for s in STORES if s not in (151, 184)], reverse=True); lv = sorted(x[0] for x in lift); pc = lambda p: lv[int(p * (len(lv) - 1))]; hist = defaultdict(int)
for v, _ in lift: hist[math.floor(v * 40) * 2.5] += 1
at = lambda n: [x for x in wc if x['ins_rev']]
write('insights', {'as_of': weeks[L]['d1'], 'window': {'new_from': '2026-01-05', 'new_to': '2026-05-31', 'season_from': '2025-10-06', 'season_to': '2025-12-28', 'year_to': '2026-11-29', 'quiet_since': '2026-09-01'}, 'new_curve': {'n': 96470, 'pts': [[d, round(.352 * (1 - math.exp(-d / 69)) * (1 + .004 * math.sin(d)), 4)] for d in range(0, 183, 7)]},
 'q4_groups': [dict(g=g, n=n, r=round(b / n, 4), y=round(v / n, 2)) for g, f in G.items() for n, b, v in [q4(f)]], 'q4': {'n': qa[0], 'back': qa[1]}, 'q4_onevisit_gone': {'n': one[0] - one[1]}, 'ret_value': 213.4, 'days': [dict(k=k + 1, n=n, net=round(n * a)) for k, (n, a) in enumerate(zip(dn, avg))],
 'omni': [dict(g='Store + e-shop', n=om[0], avg=381), dict(g='Store only', n=om[1], avg=round(store_avg, 1)), dict(g='E-shop only', n=om[2], avg=121)], 'inst': [dict(i=False, n=inst[1], avg=round((tcs - inst[0] * ia) / inst[1], 1)), dict(i=True, n=inst[0], avg=ia)],
 'gate_axe': [dict(k=k, r=r) for k, r in (('SPA', .482), ('SKINCARE', .417), ('HAIR', .391), ('MAKEUP', .334), ('BODY', .306), ('SUN', .271), ('FRAGRANCE', .243))], 'gate_brand': [dict(k=k, r=r) for k, r in (('TESSALINE', .446), ('ISAROU', .431), ('HOUSE BRAND', .402), ('CALYSTRE', .377), ('ORVELLE', .318), ('VELMORA', .262), ('KESTRINE', .238), ('QUILLAINE', .221), ('COBALT NINE', .207))],
 'rep_value': {'after': 158.6}, 'quiet': [dict(t='Gold', q=4870, net=1_936_000), dict(t='Platinum', q=1240, net=871_000)], 'store': dict(p10=pc(.1), p25=pc(.25), p90=pc(.9)), 'store_gap': {'stores': 21, 'cust': 3180}, 'store_rows': [dict(st=s, lift=v) for v, s in lift], 'store_hist': [dict(b=b, n=n) for b, n in sorted(hist.items())],
 'reach': {'n': 37260, 'net': 4_318_000}, 'underrec': {'n': 1930}, 'pstore': [412_700, .713], 'crm_groups': [dict(g=g, rev=v['rev'], dlv=v['dlv']) for g, v in cg.items()], 'attr': {'n': len(late), 'ins': sum(r['ins_rev'] for r in wc if r['ins_rev']), 'ga': sum(r['rev'] for r in wc if r['ins_rev'])}})
nocard = 1 - sum(ch['card'][k][i] for k in (0, 1) for i in range(N)) / sum(ch['tickets'][k][i] for k in (0, 1) for i in range(N))
write('overview', {'tenant': {'id': 'demo', 'name': 'Demo retailer', 'currency': 'EUR'}, 'as_of': '2026-12-20', 'model': {'customers': round(cust * 1.43)}, 'ranking': {'customers': 118_400, 'top_decile_lift': 4.3}, 'checks': {'tickets_without_card': round(nocard, 4)}})
# the sums that must hold
for i in range(N):
    a = ch['net'][0][i] + ch['net'][1][i]; assert ch['net'][0][i] == sum(s[i] or 0 for s in st['net']) and a == sum(r[1] for r in daily[7 * i:7 * i + 7]); assert sum(b[i] for b in br['net']) == sum(c[i] for c in cat['net']) == products_net[i][0]
assert sum(r['n'] for r in cube if r['c'] == 'store' and r['r'] and r['t']) == sum(r['n'] for r in lists)
print('week', weeks[L]['w'], 'net', ch['net'][0][L] + ch['net'][1][L], 'ly', ch['net'][0][LY] + ch['net'][1][LY], '| year', sum(ch['net'][k][i] for k in (0, 1) for i in year), '| customers', cust, 'christmas', qa, '| products', len(P), '| files', {f.stem: f.stat().st_size // 1024 for f in OUT.glob('*.json')})
