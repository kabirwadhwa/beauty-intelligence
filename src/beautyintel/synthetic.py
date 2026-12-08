"""Synthetic retailer in the back-office extract format, for tests, demos and onboarding rehearsals.
No real person or retailer is represented."""
from __future__ import annotations
import csv
import datetime as dt
import random
from pathlib import Path

BRANDS = ["MAISON LUMEA", "AURELLE", "NOCTIS", "VERDANT", "CLAIRE DE LUNE", "ATELIER NOIR", "PETALE", "SOLENNE"]
AXES = [("ALCOOL", "ALCOOL", ["EDP 50ML VP", "EDP 100ML VP", "EDT 75ML VP"], (55, 140)),
        ("SOIN", "SOIN VISAGE", ["CREME JOUR 50ML POT", "SERUM 30ML FL", "LOTION 200ML FL"], (25, 120)),
        ("MAQUILLAGE", "YEUX", ["MASCARA VOLUME", "CRAYON YEUX"], (18, 38)),
        ("MAQUILLAGE", "LEVRES", ["ROUGE A LEVRES 3.5G"], (22, 45)),
        ("ALCOOL", "COFFRET ALCOOL", ["CN25 COFFRET EDP 50ML+LAIT 75ML", "CN26 COFFRET EDP 50ML+10ML"], (70, 130))]
SEGS = ["VIP", "LOYAL", "REGULAR", "ONE-OFFS", "NEW", "LAPSED", "INACTIVE", ""]


def fmt(x: float) -> str:  # the extract's number format: thousands separators, leading space on negatives
    s = f"{abs(x):,.2f}".rstrip("0").rstrip(".")
    return (" -" + s) if x < 0 else s


def generate(out: str | Path, customers: int = 3000, seed: int = 1, stores: int = 12) -> dict:
    rnd = random.Random(seed); out = Path(out); out.mkdir(parents=True, exist_ok=True)
    store_codes = [2000 + i for i in range(stores)] + [1050]
    products = []
    pid = 100000
    for b in BRANDS:
        for axe, fam, names, (lo, hi) in AXES:
            for nm in names:
                pid += 1; products.append((pid, f"{nm}" if nm.startswith("CN") else f"{b[:6]} {nm}", b, axe, fam, round(rnd.uniform(lo, hi), 2)))
    cards = [str(9990000000000 + rnd.randrange(10**9)) for _ in range(customers)]
    cust = [(c, rnd.choices(SEGS, [5, 10, 25, 30, 8, 15, 3, 4])[0], rnd.choice(store_codes)) for c in cards]
    seasons = [(dt.date(2025, 11, 10), dt.date(2025, 12, 14), 1.0), (dt.date(2026, 11, 30), dt.date(2026, 12, 7), 0.25)]
    tid = 400000000
    det = [["N° de Ticket", "Card Number", "N° de ligne du ticket", "Code Matching", "Magasin Code", "Id Retek", "Designation Produit", "Marque",
            "Code Marque Deps", "Diffusion", "Axe", "Famille", "PAHT Plateforme", "Vente en volume", "Ventes au PVTTC Constaté", "Promotionflag", "MATCHING"]]
    rap = [["Date Transac", "AAAASS", "AAAAMM", "AAAA", "Magasin Code", "Globaltxnid", "Promo Id", "Nb de Promotions", "Nb de Promotions axe", "Prom Desc", "Montant"]]
    for card, seg, home in cust:
        prob = {"VIP": .95, "LOYAL": .8, "REGULAR": .6, "ONE-OFFS": .45, "NEW": .4, "LAPSED": .35, "INACTIVE": .3, "": .3}[seg]
        for d0, d1, mult in seasons:
            if rnd.random() > prob * mult * (1.6 if d0.year == 2026 and seg in ("VIP", "LOYAL") else 1): continue
            for _ in range(1 + (rnd.random() < .3)):
                tid += 1; day = d0 + dt.timedelta(days=rnd.randrange((d1 - d0).days + 1)); st = home if rnd.random() < .8 else rnd.choice(store_codes)
                c = card if rnd.random() > .03 else ""
                for ln, p in enumerate(rnd.sample(products, rnd.choice([1, 1, 2, 3]))):
                    det.append([fmt(tid), c, str(ln * 2), fmt(tid * 100 + ln * 2), fmt(st), fmt(p[0]), p[1], p[2], fmt(1400 + BRANDS.index(p[2])), "SELECTIF", p[3], p[4], "0", "1", fmt(p[5]), "0", ""])
                    if rnd.random() < .35:
                        disc = -round(p[5] * rnd.choice([.2, .25, .3]), 2)
                        det.append([fmt(tid), c, str(ln * 2 + 1), fmt(tid * 100 + ln * 2 + 1), fmt(st), fmt(p[0]), p[1], p[2], fmt(1400 + BRANDS.index(p[2])), "SELECTIF", p[3], p[4], "0", "0", fmt(disc), " -1", fmt(disc)])
                wk = int(day.strftime("%G%V"))
                rap.append([f"{day.month}/{day.day}/{day.strftime('%y')}", fmt(wk), fmt(day.year * 100 + day.month), fmt(day.year), fmt(st), fmt(tid), "25690", "1", "1", "LOYALTY EARNING", "1.5"])
    # one staff card with many tickets, to be excluded
    for i in range(30):
        tid += 1; day = dt.date(2025, 11, 10) + dt.timedelta(days=i); p = products[0]
        det.append([fmt(tid), "9990000000001", "0", fmt(tid * 100), fmt(store_codes[0]), fmt(p[0]), p[1], p[2], fmt(1400), "SELECTIF", p[3], p[4], "0", "1", fmt(p[5]), "0", ""])
        rap.append([f"{day.month}/{day.day}/{day.strftime('%y')}", "202546", "202511", "2025", fmt(store_codes[0]), fmt(tid), "25690", "1", "1", "LOYALTY EARNING", "1.5"])
    def write(path, pre, rows):
        with open(path, "w", newline="", encoding="utf-8") as f:
            f.write(pre)
            w = csv.writer(f, quoting=csv.QUOTE_ALL, lineterminator="\r\n"); w.writerows(rows)
            w.writerow(["Somme :"] + [""] * (len(rows[0]) - 1)); w.writerow([fmt(len(rows) - 1)] + [""] * (len(rows[0]) - 1))
    write(out / "Detail.csv", '"Détail Ticket Promotions"\r\n\r\n', det)
    write(out / "Rapport IT.csv", '\r\n"Titre du rapport"\r\n\r\n', rap)
    with open(out / "customers.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["Insider Id", "Customer Id", "UUID", "Card Number", "Rfm Score Asw", "Preferred Store Id"])
        for i, (card, seg, home) in enumerate(cust):
            if i % 25 == 0: continue  # some cards are not in the CRM
            w.writerow([f"ins-{seed}-{i}", f"CUST-SYN-{seed}-{i}", "", card, seg, home])
        w.writerow([f"ins-{seed}-staff", "CUST-SYN-staff", "", "9990000000001", "REGULAR", store_codes[0]])
    return {"dir": str(out), "detail_lines": len(det) - 1, "tickets": tid - 400000000, "customers": customers, "stores": store_codes}
