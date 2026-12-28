"""The analyst's toolkit inside the page: SQL over the tills, Excel and PowerPoint helpers. Loaded once per session."""
import ast, asyncio, builtins, datetime as dt, io, json, os, re, sys, time, traceback
import duckdb, pandas as pd, numpy as np
import bridge   # provided by the worker: fetch(path) -> bytes on disk, emit(json)

WORK = "/work"; os.makedirs(WORK, exist_ok=True); os.makedirs("/data", exist_ok=True); os.chdir(WORK)
pd.set_option("display.width", 220, "display.max_columns", 40, "display.max_rows", 60, "display.max_colwidth", 60, "display.float_format", lambda v: f"{v:,.4f}".rstrip("0").rstrip(".") if abs(v) < 1000 else f"{v:,.2f}")
con = duckdb.connect(); con.execute("set threads=1"); con.execute("set preserve_insertion_order=false"); con.execute("set memory_limit='2200MB'")
MONTHLY, QUARTERLY, ON_DEMAND = {"lines", "sales"}, {"tickets", "ticket_promos"}, {"cards", "crm_ids", "contact_list"}
SMALL = ("products", "promos", "stores", "daily_store", "daily_brand", "product_facts", "market_prices")
STORE = {}            # what the data folder holds: {"lines": ["2025-01", ...], ...}
_have, _views = set(), {}

async def _get(path):
    if path not in _have:
        await bridge.fetch(path); _have.add(path)
    return "/data/" + path

def _parts(kind, a, b):
    a, b = pd.Timestamp(a), pd.Timestamp(b)
    if kind == "lines": want = [str(p) for p in pd.period_range(a, b, freq="M")]
    else: want = [f"{p.year}-Q{p.quarter}" for p in pd.period_range(a, b, freq="Q")]
    return [w for w in want if w in STORE[kind]]

async def need(table, start=None, end=None):
    """Load a table for a period (dates included). Only for periods sql() cannot read from the query text."""
    if table in ON_DEMAND:
        con.execute(f"create or replace view {table} as select * from read_parquet('{await _get(table + '.parquet')}')"); return
    kind = "lines" if table == "sales" else table
    if kind not in STORE: raise ValueError(f"unknown table {table}")
    got = _views.setdefault(kind, set()); new = [p for p in _parts(kind, start, end) if p not in got]
    for p in new: await _get(f"{kind}/{p}.parquet"); got.add(p)
    if new: _bind(kind)

def _bind(kind):
    files = ",".join(f"'/data/{kind}/{p}.parquet'" for p in sorted(_views[kind]))
    con.execute(f"create or replace view {kind} as select * from read_parquet([{files}])")
    if kind == "lines":
        con.execute("""create or replace view sales as select l.*, case when l.store=1050 then 'e-shop' else 'store' end channel, p.name, p.brand, p.supplier, p.axe, p.famille, p.diffusion, p.brand_code, p.unit_cost,
          coalesce(p.brand_code=1853,false) is_gift_card, coalesce(p.diffusion in ('SELECTIF','MARQUES EXCL/MRD','PARAPHARMACIE','ACCESSOIRES'),false) is_product from lines l left join products p using(retek)""")

_D = r"(?:date\s*|timestamp\s*)?'(20\d\d-\d\d-\d\d)[^']*'"
def _ranges(q):
    """The periods a query reads. Clear ranges are loaded alone; anything else loads from the first to the last date named."""
    out, rest = [], q
    for pat in (rf"between\s+{_D}\s+and\s+{_D}", rf">=?\s*{_D}\s+and\s+[\w.]+\s*<=?\s*{_D}"):
        for m in re.finditer(pat, rest, re.I): out.append((m[1], m[2]))
        rest = re.sub(pat, " ", rest, flags=re.I)
    left = re.findall(_D, rest, re.I)
    if left:
        every = re.findall(_D, q, re.I); out = [(min(every), max(every))]
    return out

async def sql(query, *params):
    """Run DuckDB SQL and return a DataFrame. Loads the months that the dates written in the query cover."""
    words = set(re.findall(r"[a-z_]+", re.sub(r"'[^']*'", "", query.lower())))
    for t in words & ON_DEMAND: await need(t)
    big = words & (MONTHLY | QUARTERLY)
    if big:
        rs = _ranges(query)
        if not rs and not all(_views.get("lines" if t == "sales" else t) for t in big):
            raise ValueError(f"Write the period in the query (d between date 'YYYY-MM-DD' and date 'YYYY-MM-DD'), or call await need(table, start, end) first. Tables: {sorted(big)}")
        for a, b in rs:
            if a > b: raise ValueError(f"Period runs backwards: {a} to {b}")
            for t in big: await need(t, a, b)
            if b > STORE["to"]: print(f"[data note] The tills end on {STORE['to']}; the query asks up to {b}.")
        if not rs: print("[data note] No date in this query, so it covers only what is loaded: " + coverage())
    df = con.execute(query, list(params) or None).df()
    for c in df.columns:
        if str(df[c].dtype).startswith("datetime64") and len(df) and (df[c].dropna().dt.normalize() == df[c].dropna()).all(): df[c] = df[c].dt.date
    return df

def coverage(): return "; ".join(f"{k}: {min(v)} to {max(v)} ({len(v)} parts)" for k, v in _views.items() if v) or "nothing"

async def project_file(path):
    """Copy a file of the project (such as reports/offer_split/x.pptx) into the working folder and return its name."""
    name = os.path.basename(path); await bridge.project(path, f"{WORK}/{name}"); return name

async def packages(*names):
    """Load scipy, scikit-learn when needed."""
    await bridge.packages(json.dumps(names))

# ---------- things shown in the chat
def show(df, title="", note=""):
    """Show a DataFrame as a table in the chat (up to 200 rows)."""
    if isinstance(df, pd.Series): df = df.reset_index()
    if not isinstance(df.index, pd.RangeIndex): df = df.reset_index()
    bridge.emit(json.dumps({"show": "table", "title": title, "note": note, "columns": [str(c) for c in df.columns], "rows": _plain(df.head(200)), "total": len(df)}))

def chart(df, x, y, kind="bar", title="", unit="", note=""):
    """Show a chart in the chat. kind: bar, line. y: a column or a list of columns. unit: €, % or empty."""
    y = [y] if isinstance(y, str) else list(y); d = df.reset_index() if x not in df.columns else df
    bridge.emit(json.dumps({"show": "chart", "kind": kind, "title": title, "unit": unit, "note": note, "x": [str(v) for v in d[x]][:200], "series": [{"name": str(c), "values": [None if pd.isna(v) else float(v) for v in d[c]][:200]} for c in y]}))

def _cell(v):
    if v is None or v is pd.NaT or (isinstance(v, float) and (v != v or v in (float("inf"), float("-inf")))): return None
    if isinstance(v, (bool, np.bool_)): return bool(v)
    if isinstance(v, (int, np.integer)): return int(v)
    if isinstance(v, (float, np.floating)): return float(v)
    return v if isinstance(v, str) else str(v)
def _plain(df): return [[_cell(v) for v in r] for r in df.itertuples(index=False, name=None)]

# ---------- Excel
def excel(path, sheets, notes=None):
    """Write DataFrames to a formatted workbook. sheets: {"Tab name": df}. notes: {"Tab name": "source and definitions"}."""
    from openpyxl import Workbook
    from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
    from openpyxl.utils import get_column_letter as L
    wb = Workbook(); wb.remove(wb.active); wb._fonts[0].name = "Arial"; wb._named_styles["Normal"].font = Font(name="Arial", sz=11)
    for name, df in sheets.items():
        ws = wb.create_sheet(str(name)[:31])
        if not isinstance(df.index, pd.RangeIndex): df = df.reset_index()
        ws.append([str(c) for c in df.columns])
        for r in df.itertuples(index=False, name=None): ws.append([v if isinstance(v, (dt.date, dt.datetime)) and v is not pd.NaT else _cell(v) for v in r])
        for c in ws[1]: c.font = Font(name="Arial", bold=True, color="FFFFFF"); c.fill = PatternFill("solid", fgColor="1F2937"); c.alignment = Alignment(wrap_text=True, vertical="center")
        for i, c in enumerate(df.columns, 1):
            n = str(c).lower(); s = df.iloc[:, i - 1]; num = pd.api.types.is_numeric_dtype(s) and s.dtype != bool; top = s.abs().max() if num and len(s) else 0
            f = None
            if num: f = "0.0%" if any(k in n for k in ("%", "pct", "share", "rate", "vs ", "change", "growth")) and (top or 0) <= 20 else "#,##0" if pd.api.types.is_integer_dtype(s) or (top or 0) >= 1000 else "#,##0.00"
            if any(k in n for k in ("ticket_id", "card", "retek", "code", "store", "year")) and num and pd.api.types.is_integer_dtype(s): f = "0"
            for cell in ws[L(i)][1:]:
                if f: cell.number_format = f
            ws.column_dimensions[L(i)].width = min(46, max(10, 2 + max([len(str(c))] + [len(f"{v:,.0f}" if num and pd.notna(v) else str(v)) for v in s.head(300)])))
        ws.freeze_panes = "A2"; ws.auto_filter.ref = ws.dimensions
        if notes and notes.get(name): ws.cell(ws.max_row + 2, 1, notes[name]).font = Font(name="Arial", italic=True, color="6B7280")
    wb.save(path); return path

# ---------- PowerPoint
class Deck:
    """A clean 16:9 PowerPoint with native, editable charts and tables.
    d = Deck("name.pptx"); d.title("Title", "subtitle"); d.slide("The finding as a sentence", bullets=[...], table=df, chart=dict(kind="bar"|"line"|"stacked"|"pie", x=[...], series={"2025": [...], "2026": [...]}, fmt="#,##0"), kpis=[("€1.2M","net sales","+4%")], note="Source, period, basis"); d.save()"""
    INK, SOFT, LINE, HEAD = "1F2937", "6B7280", "D1D5DB", "F3F4F6"; PAL = ["1D4ED8", "9CA3AF", "0F766E", "B45309", "7C3AED", "BE123C"]
    def __init__(self, path, template=None):
        from pptx import Presentation
        from pptx.util import Inches
        self.path, self.prs = path, Presentation(template) if template else Presentation()
        if not template: self.prs.slide_width, self.prs.slide_height = Inches(13.333), Inches(7.5)
        self.k = self.prs.slide_width / Inches(13.333)
    def _blank(self):
        lay = min(self.prs.slide_layouts, key=lambda l: len(l.placeholders)); s = self.prs.slides.add_slide(lay)
        for p in list(s.placeholders): p._element.getparent().remove(p._element)
        return s
    def text(self, slide, txt, x, y, w, h, size=16, bold=False, color=None, align="left", bullets=False):
        """Text box in inches. txt: a string or a list of paragraphs; **bold** is honoured. The size shrinks to fit the box."""
        from pptx.dml.color import RGBColor
        from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
        from pptx.util import Inches, Pt
        k = self.k; box = slide.shapes.add_textbox(Inches(x * k), Inches(y * k), Inches(w * k), Inches(h * k)); tf = box.text_frame; tf.word_wrap = True
        tf.margin_left = tf.margin_right = tf.margin_top = tf.margin_bottom = 0; tf.vertical_anchor = MSO_ANCHOR.TOP
        paras = [str(t) for t in (txt if isinstance(txt, (list, tuple)) else [txt])]
        while size > 10 and sum(max(1, -(-len(p.replace("**", "")) * size * (.6 if bold else .53) // (72 * w))) for p in paras) * size * 1.22 / 72 + (len(paras) - 1) * size * .5 / 72 > h: size -= 1
        for i, p in enumerate(paras):
            par = tf.paragraphs[0] if i == 0 else tf.add_paragraph(); par.alignment = {"left": PP_ALIGN.LEFT, "center": PP_ALIGN.CENTER, "right": PP_ALIGN.RIGHT}[align]; par.line_spacing = 1.1
            if i: par.space_before = Pt(size * .5)
            for j, part in enumerate(re.split(r"\*\*(.+?)\*\*", ("•  " if bullets else "") + p)):
                if part: r = par.add_run(); r.text = part; r.font.size = Pt(size); r.font.bold = bold or j % 2 == 1; r.font.name = "Arial"; r.font.color.rgb = RGBColor.from_string(color or self.INK)
        return box
    def title(self, title, sub=""):
        s = self._blank(); self.text(s, title, .8, 2.5, 11.7, 1.7, 40, True); self.text(s, sub, .8, 4.3, 11.7, 1, 20, color=self.SOFT); return s
    def table(self, slide, df, x, y, w, h, size=12):
        from pptx.dml.color import RGBColor
        from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
        from pptx.util import Inches, Pt
        if not isinstance(df.index, pd.RangeIndex): df = df.reset_index()
        k, rows, cols = self.k, len(df) + 1, len(df.columns); rh = min(.42, h / rows)
        if rh < .2: raise ValueError(f"{len(df)} rows do not fit on a slide: keep about {int(h / .24) - 1}, or split the table")
        size = min(size, int(rh * 72 / 1.75)); t = slide.shapes.add_table(rows, cols, Inches(x * k), Inches(y * k), Inches(w * k), Inches(rh * rows * k)).table
        t._tbl.tblPr.set("bandRow", "0"); fm = [[str(c) for c in df.columns]] + [[self._fmt(v, c) for v, c in zip(r, df.columns)] for r in df.itertuples(index=False, name=None)]
        lens = [min(60, max(4, max(len(r[i]) for r in fm))) for i in range(cols)]
        for i in range(cols): t.columns[i].width = int(Inches(w * k) * lens[i] / sum(lens))
        for r in range(rows):
            t.rows[r].height = Inches(rh * k)
            for c in range(cols):
                cell = t.cell(r, c); num = r and pd.api.types.is_numeric_dtype(df.iloc[:, c]) or (not r and pd.api.types.is_numeric_dtype(df.iloc[:, c])); cell.text = fm[r][c]; cell.vertical_anchor = MSO_ANCHOR.MIDDLE
                cell.margin_top = cell.margin_bottom = Inches(.02); cell.margin_left = cell.margin_right = Inches(.08); cell.fill.solid(); cell.fill.fore_color.rgb = RGBColor.from_string(self.INK if r == 0 else "FFFFFF" if r % 2 else self.HEAD)
                p = cell.text_frame.paragraphs[0]; p.alignment = PP_ALIGN.RIGHT if num else PP_ALIGN.LEFT
                for run in p.runs: run.font.size = Pt(size); run.font.bold = r == 0; run.font.name = "Arial"; run.font.color.rgb = RGBColor.from_string("FFFFFF" if r == 0 else self.INK)
        return t
    @staticmethod
    def _fmt(v, c=""):
        v = _cell(v)
        if v is None: return "–"
        if isinstance(v, float): return f"{v:,.0f}" if abs(v) >= 1000 or v == int(v) else f"{v:,.2f}"
        if isinstance(v, int) and not isinstance(v, bool) and not any(k in str(c).lower() for k in ("store", "code", "year", "retek")): return f"{v:,}"
        return str(v)
    def chart(self, slide, x, y, w, h, kind="bar", series=None, fmt="#,##0", labels=None, cats=None, title=None):
        from pptx.chart.data import CategoryChartData
        from pptx.dml.color import RGBColor
        from pptx.enum.chart import XL_CHART_TYPE as T, XL_LEGEND_POSITION
        from pptx.util import Inches, Pt
        cats = [str(c) for c in cats]; d = CategoryChartData(number_format=fmt); d.categories = cats
        for n, v in series.items(): d.add_series(str(n), [None if pd.isna(a) else float(a) for a in v])
        horiz = kind == "bar" and (len(cats) > 8 or max(map(len, cats)) > 14); typ = {"bar": T.BAR_CLUSTERED if horiz else T.COLUMN_CLUSTERED, "line": T.LINE_MARKERS if len(cats) < 32 else T.LINE, "stacked": T.COLUMN_STACKED, "pie": T.DOUGHNUT}[kind]
        k = self.k; c = slide.shapes.add_chart(typ, Inches(x * k), Inches(y * k), Inches(w * k), Inches(h * k), d).chart; c.font.size = Pt(12); c.font.name = "Arial"; c.has_title = bool(title)
        if title: c.chart_title.text_frame.text = title; c.chart_title.text_frame.paragraphs[0].runs[0].font.size = Pt(13)
        c.has_legend = len(series) > 1 or kind == "pie"
        if c.has_legend: c.legend.position = XL_LEGEND_POSITION.TOP if kind != "pie" else XL_LEGEND_POSITION.RIGHT; c.legend.include_in_layout = False
        labels = labels if labels is not None else len(cats) * len(series) <= 26; pl = c.plots[0]; pl.has_data_labels = labels
        if labels: pl.data_labels.number_format = fmt; pl.data_labels.number_format_is_linked = False; pl.data_labels.font.size = Pt(11)
        if kind != "pie":
            va, ca = c.value_axis, c.category_axis; va.has_major_gridlines = not labels; va.visible = not labels; ca.format.line.color.rgb = RGBColor.from_string(self.LINE); va.tick_labels.number_format = fmt; va.tick_labels.number_format_is_linked = False
            if va.has_major_gridlines: va.major_gridlines.format.line.color.rgb = RGBColor.from_string("E5E7EB")
            if horiz: ca.reverse_order = True
            if kind in ("bar", "stacked"): pl.gap_width = 60; pl.overlap = 100 if kind == "stacked" else -5
            for i, s in enumerate(pl.series):
                col = RGBColor.from_string(self.PAL[(len(series) - 1 - i if len(series) == 2 else i) % 6])
                if kind == "line": s.format.line.color.rgb = col; s.format.line.width = Pt(2.5); s.smooth = False; s.marker.format.fill.solid(); s.marker.format.fill.fore_color.rgb = col
                else: s.format.fill.solid(); s.format.fill.fore_color.rgb = col; s.invert_if_negative = False
        else:
            for i in range(len(cats)): f = pl.series[0].points[i].format.fill; f.solid(); f.fore_color.rgb = RGBColor.from_string(self.PAL[i % 6])
        return c
    def slide(self, title, bullets=None, table=None, chart=None, kpis=None, note=""):
        s = self._blank(); self.text(s, title, .6, .45, 12.1, 1, 28, True); y, bottom = 1.6, 6.75
        if kpis:
            w = 12.1 / len(kpis)
            for i, kp in enumerate(kpis): a, b, c = (list(kp) + ["", ""])[:3]; self.text(s, a, .6 + i * w, y, w - .3, .65, 34, True); self.text(s, b, .6 + i * w, y + .68, w - .3, .35, 14, color=self.SOFT); self.text(s, c, .6 + i * w, y + 1.02, w - .3, .35, 14, True)
            y += 1.6
        h = bottom - y; parts = [p for p in ("chart" if chart else "", "table" if table is not None else "", "bullets" if bullets else "") if p]
        ws = {1: [12.1], 2: [7.6, 4.1] if parts[-1:] == ["bullets"] else [6, 5.7], 3: [5, 4, 2.7]}.get(len(parts), []); x = .6
        for p, w in zip(parts, ws):
            if p == "chart": o = dict(chart); o["cats"] = o.pop("x", o.get("cats")); self.chart(s, x, y, w, h, **o)
            if p == "table": self.table(s, table, x, y, w, h)
            if p == "bullets": self.text(s, bullets, x, y + .1, w, h - .1, 18, bullets=True)
            x += w + .4
        if note: self.text(s, note, .6, 6.92, 12.1, .35, 11, color=self.SOFT)
        return s
    def save(self): self.prs.save(self.path); return self.path

def check_deck(path):
    """Problems a person would see: text that overflows its box, shapes off the slide, boxes on top of each other."""
    from pptx import Presentation
    prs = Presentation(path); E = 914400; out = []
    for n, s in enumerate(prs.slides, 1):
        boxes = []
        for sh in s.shapes:
            if sh.left is None: continue
            x, y, w, h = (v / E for v in (sh.left, sh.top, sh.width, sh.height)); full = w * h > .8 * prs.slide_width * prs.slide_height / E / E
            if x < -.05 or y < -.05 or x + w > prs.slide_width / E + .05 or y + h > prs.slide_height / E + .05: out.append(f"slide {n}: '{sh.name}' runs off the slide")
            if sh.has_text_frame and sh.text_frame.text.strip():
                t = 0
                for p in sh.text_frame.paragraphs:
                    z = max([r.font.size.pt for r in p.runs if r.font.size] or [0])
                    if z: t += max(1, -(-len(p.text) * z * .5 // (72 * max(w, .1)))) * z * 1.2 / 72
                if t > h * 1.15 + .1: out.append(f"slide {n}: text overflows in '{sh.text_frame.text[:40]}'")
            if not full and (sh.has_chart or getattr(sh, "has_table", False) or (sh.has_text_frame and sh.text_frame.text.strip())): boxes.append((sh.name, x, y, x + w, y + h))
        for i, a in enumerate(boxes):
            for b in boxes[i + 1:]:
                ox, oy = min(a[3], b[3]) - max(a[1], b[1]), min(a[4], b[4]) - max(a[2], b[2])
                if ox > .15 and oy > .15 and ox * oy > .25 * min((a[3] - a[1]) * (a[4] - a[2]), (b[3] - b[1]) * (b[4] - b[2])): out.append(f"slide {n}: '{a[0]}' and '{b[0]}' overlap")
    return out[:20]

# ---------- what the page shows of a file
_books = {}
def _book(path):
    from openpyxl import load_workbook
    m = os.stat(path).st_mtime_ns
    if path not in _books or _books[path][0] != m: _books[path] = (m, load_workbook(path, keep_vba=path.endswith(".xlsm")), load_workbook(path, data_only=True))
    return _books[path]
def _hex(c):
    v = getattr(c, "rgb", None); return "#" + v[-6:] if c is not None and c.type == "rgb" and isinstance(v, str) and v != "00000000" else None
def workbook_view(path, rows=400, cols=60):
    _, wb, val = _book(path); out = []
    for ws in wb.worksheets:
        R, C = min(ws.max_row, rows), min(ws.max_column, cols); cells = {}
        from openpyxl.utils import get_column_letter as L
        for row in ws.iter_rows(min_row=1, max_row=R, max_col=C):
            for c in row:
                if c.value is None and not (c.has_style and c.fill.fill_type == "solid"): continue
                f = isinstance(c.value, str) and c.value.startswith("="); v = val[ws.title][c.coordinate].value if f and ws.title in val.sheetnames else c.value
                if not isinstance(c.value, (str, int, float, bool, type(None), dt.date, dt.datetime, dt.time)): f, v = True, val[ws.title][c.coordinate].value
                e = {"v": _xl(v)}
                if f: e["f"] = c.value if isinstance(c.value, str) else str(getattr(c.value, "text", c.value))
                if c.number_format != "General": e["n"] = c.number_format
                if c.has_style:
                    if c.font.b: e["b"] = 1
                    k = _hex(c.font.color) if c.font.color is not None else None
                    if k: e["c"] = k
                    k = _hex(c.fill.fgColor) if c.fill.fill_type == "solid" else None
                    if k: e["g"] = k
                    if c.alignment.horizontal in ("center", "right"): e["a"] = c.alignment.horizontal
                cells[c.coordinate] = e
        out.append({"name": ws.title, "rows": R, "cols": C, "all_rows": ws.max_row, "all_cols": ws.max_column, "cells": cells, "widths": [round(ws.column_dimensions[L(i)].width or 10) for i in range(1, C + 1)], "merged": [str(m) for m in ws.merged_cells.ranges][:200], "state": ws.sheet_state, "drawings": len(ws._charts) + len(ws._images)})
    return out
def _xl(v):
    if isinstance(v, dt.datetime): return (v - dt.datetime(1899, 12, 30)).total_seconds() / 86400
    if isinstance(v, dt.date): return (v - dt.date(1899, 12, 30)).days
    if isinstance(v, dt.time): return (v.hour * 3600 + v.minute * 60 + v.second) / 86400
    return _cell(v)
def set_cell(path, sheet, ref, text):
    """An edit typed by the person in the grid."""
    _, wb, _ = _book(path); keep_versions([path]); c = wb[sheet][ref]; t = text.strip()
    if t == "": v = None
    elif t.startswith("="): v = t
    else:
        n = t.replace("\u202f", "").replace("\xa0", "").replace(" ", "").replace("€", ""); pct = n.endswith("%"); n = n.rstrip("%"); v = t
        if re.fullmatch(r"-?\d+(\.\d+)?|-?\d{1,3}(,\d{3})+(\.\d+)?", n): v = float(n.replace(",", "")); v = v / 100 if pct else int(v) if v == int(v) and "." not in n else v
        elif re.fullmatch(r"-?\d+,\d+", n): v = float(n.replace(",", ".")); v = v / 100 if pct else v
        elif re.fullmatch(r"\d{4}-\d\d-\d\d", t): v = dt.date.fromisoformat(t)
    c.value = v; wb.save(path); _books.pop(path, None)

def deck_view(path):
    from pptx import Presentation
    import base64
    prs = Presentation(path); E = 12700; slides = []
    def col(f):
        try: return "#" + str(f.rgb)
        except Exception: return None
    def walk(shapes, ox=0, oy=0):
        for sh in shapes:
            if sh.shape_type == 6: yield from walk(sh.shapes); continue
            if sh.left is None: continue
            o = {"x": sh.left / E, "y": sh.top / E, "w": sh.width / E, "h": sh.height / E}
            try:
                if sh.fill.type == 1: o["fill"] = col(sh.fill.fore_color)
            except Exception: pass
            if getattr(sh, "has_chart", False) and sh.has_chart:
                c = sh.chart; o["chart"] = {"type": str(c.chart_type).split(" ")[0], "cats": [str(x) for x in c.plots[0].categories][:60], "series": [{"name": s.name, "values": [None if v is None else float(v) for v in s.values][:60]} for s in c.plots[0].series]}
            elif getattr(sh, "has_table", False) and sh.has_table:
                t = sh.table; o["table"] = [[{"t": c.text, "s": next((r.font.size.pt for p in c.text_frame.paragraphs for r in p.runs if r.font.size), 12), "b": any(r.font.bold for p in c.text_frame.paragraphs for r in p.runs), "fill": col(c.fill.fore_color) if c.fill.type == 1 else None, "c": next((col(r.font.color) for p in c.text_frame.paragraphs for r in p.runs if r.font.color and r.font.color.type), None), "a": str(c.text_frame.paragraphs[0].alignment or "")} for c in row.cells] for row in t.rows]; o["cols"] = [c.width / E for c in t.columns]; o["rh"] = [r.height / E for r in t.rows]
            elif sh.shape_type == 13:
                b = sh.image.blob
                if len(b) < 1500000 and sh.image.content_type in ("image/png", "image/jpeg", "image/gif"): o["img"] = f"data:{sh.image.content_type};base64," + base64.b64encode(b).decode()
            elif sh.has_text_frame:
                o["text"] = [{"a": str(p.alignment or ""), "runs": [{"t": r.text, "s": r.font.size.pt if r.font.size else None, "b": bool(r.font.bold), "f": r.font.name, "c": col(r.font.color) if r.font.color and r.font.color.type else None} for r in p.runs]} for p in sh.text_frame.paragraphs]
            yield o
    for s in prs.slides: slides.append({"shapes": list(walk(s.shapes)), "notes": s.notes_slide.notes_text_frame.text if s.has_notes_slide else ""})
    return {"w": prs.slide_width / E, "h": prs.slide_height / E, "slides": slides}

# ---------- running the analyst's code
G = {"__name__": "__main__", **{k: v for k, v in globals().items() if k in ("sql", "need", "coverage", "show", "chart", "excel", "Deck", "check_deck", "project_file", "packages", "con", "pd", "np", "dt", "json", "re", "os")}}
_past = {}
def files(): return {f: (os.stat(f).st_mtime_ns, os.stat(f).st_size) for f in sorted(os.listdir(WORK)) if os.path.isfile(f)}
def keep_versions(names):
    for f in names:
        if os.path.exists(f) and os.path.getsize(f) < 30e6: _past.setdefault(f, []).append(open(f, "rb").read()); del _past[f][:-15]
def undo(f):
    if not _past.get(f): return False
    open(f, "wb").write(_past[f].pop()); _books.pop(f, None); return True

async def run(code):
    before = files(); held = {f: open(f, "rb").read() for f, (_, n) in before.items() if n < 30e6}
    out, real = io.StringIO(), (sys.stdout, sys.stderr); sys.stdout = sys.stderr = out; err = None; t = time.time()
    try:
        tree = ast.parse(code); last = tree.body[-1] if tree.body and isinstance(tree.body[-1], ast.Expr) else None
        if last: tree.body[-1] = ast.Assign(targets=[ast.Name("_", ast.Store())], value=last.value); ast.fix_missing_locations(tree)
        co = compile(tree, "<analysis>", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT); r = eval(co, G)
        if asyncio.iscoroutine(r): await r
        if last and G.get("_") is not None: print(G["_"])
    except BaseException as e:
        tb = [l for l in traceback.format_exception(e)]; err = "".join(tb[-6:])[-3000:]
    finally: sys.stdout, sys.stderr = real
    changed = [f for f, s in files().items() if before.get(f) != s]
    for f in changed:
        if f in held: _past.setdefault(f, []).append(held[f]); del _past[f][:-15]
    warn = []
    for f in changed:
        try:
            if f.endswith(".pptx"): warn += [f"{f}: {w}" for w in check_deck(f)]
        except Exception as e: warn.append(f"{f} cannot be opened: {e}")
    text = out.getvalue()
    if len(text) > 14000: text = text[:9000] + f"\n… {len(text) - 13000} characters cut …\n" + text[-4000:]
    return json.dumps({"output": text, "error": err, "changed": changed, "warnings": warn, "seconds": round(time.time() - t, 1)})

async def start(manifest):
    STORE.update(json.loads(manifest))
    for t in SMALL:
        con.execute(f"create or replace view {t} as select * from read_parquet('{await _get(t + '.parquet')}')")

# ---------- new till files, added by the person in the page
PRODUCT_KINDS = "('SELECTIF','MARQUES EXCL/MRD','PARAPHARMACIE','ACCESSOIRES')"
PQ = "(format parquet, compression zstd, row_group_size 400000)"
_till = []
def till_chunk(name, cols):
    """One piece of a Power BI till extract, as tab-separated text, checked and turned into parquet."""
    cols = json.loads(cols); src, out = "/data/" + name, f"/data/new_{len(_till)}.parquet"
    n = lambda c: f'try_cast("{c}" as double)' if c in cols else "null::double"
    t = lambda c: f"nullif(trim(\"{c}\"),'')" if c in cols else "null::varchar"
    con.execute(f"""copy (select {n('GlobalTxnId')}::bigint ticket, {n('Card Number')}::bigint::varchar card, {n('MAGASIN_CODE')}::int store, {n('PRODUIT_ID_RETEK')}::bigint retek, {t('PRODUIT_LIB')} as name,
      {t('MARQUE_NOM')} brand, {n('Code Marque Deps')}::int brand_code, {t('Diffusion')} diffusion, {t('AXE_nom')} axe, {t('CLASS_NAME')} famille, {n('Quantity')} qty, {n('Amount')} amt, {n('PromotionFlag')}::int flag,
      date '1899-12-30'+floor({n('DAY_DT')})::int d, {n('PROMO_ID')}::int promo_id, {t('PROM_DESC')} promo, {t('Fournisseur')} supplier, {n('PAHT')} paht, {n('Heure')}::int h
      from read_csv('{src}', delim='\t', header=false, all_varchar=true, quote='', escape='', names={cols})) to '{out}' {PQ}""")
    os.remove(src); _till.append(out); return con.execute(f"select count(*) from '{out}'").fetchone()[0]

import glob
def till_clear():
    for f in _till:
        if os.path.exists(f): os.remove(f)
    _till.clear()

async def till_finish():
    """Adds the new days to the sales data. A day already loaded is replaced only when the new file holds at least as many of its tickets."""
    try: return json.dumps(await _till_finish())
    finally:
        till_clear()
        for f in glob.glob('/data/**/*.parquet.tmp', recursive=True): os.remove(f)
        for t in ("px", "nl", "nt", "day", "np", "oldt", "oldp"): con.execute(f"drop table if exists {t}")

async def _till_finish():
    con.execute(f"create or replace temp table px as select * from read_parquet({_till}) where ticket is not null and coalesce(name,'')<>'CASHBACK'")
    n, d0, d1, nodate = con.execute("select count(*), min(d), max(d), count(*) filter(d is null) from px").fetchone()
    if not n: raise ValueError("No ticket lines were found in this file")
    if nodate: raise ValueError(f"{nodate} lines have no date")
    if (d1 - d0).days > 120: raise ValueError(f"This file runs from {d0} to {d1}. Give one or a few weeks at a time")
    months = [str(p) for p in pd.period_range(d0, d1, freq="M")]; quarters = [f"{p.year}-Q{p.quarter}" for p in pd.period_range(d0, d1, freq="Q")]
    old = {k: [f"/data/{await _get(f'{k}/{p}.parquet')}".replace("/data//data/", "/data/") for p in ps if p in STORE[k]] for k, ps in (("lines", months), ("tickets", quarters), ("ticket_promos", quarters))}
    cards = await _get("cards.parquet")
    con.execute("create or replace temp table oldt as select ticket, d from " + (f"read_parquet({old['tickets']})" if old["tickets"] else "(select null::bigint ticket, null::date d where false)"))
    con.execute("""create or replace temp table day as with a as (select d, count(distinct ticket) n from px group by 1), b as (select d, count(*) n from oldt group by 1)
      select a.d, a.n n_new, coalesce(b.n,0) n_old, a.n >= coalesce(b.n,0) as take from a left join b using(d)""")
    con.execute("delete from px where d not in (select d from day where take) or ticket in (select ticket from oldt where d not in (select d from day where take))")
    if not con.execute("select count(*) from px").fetchone()[0]:
        return {"added": False, "from": str(d0), "to": str(d1), "why": "These days are already loaded, with at least as many tickets."}
    con.execute("delete from px a using (select ticket, retek, d, abs(amt) a from px where qty<0 and amt < -100000) b where a.ticket=b.ticket and a.retek=b.retek and abs(a.amt)=b.a and exists (select 1 from px x where x.ticket=b.ticket and x.retek=b.retek and x.amt=b.a)")
    # cards: known ones keep their number, new ones get the next
    top = con.execute(f"select max(card_id) from '{cards}'").fetchone()[0]
    con.execute(f"create or replace temp table np as select card, ({top}+row_number() over (order by card))::int card_id from (select distinct p.card from px p anti join '{cards}' c on c.card=p.card where p.card is not null)")
    fresh = con.execute("select count(*) from np").fetchone()[0]
    keep, touched = "d not in (select d from day where take)", []
    def write(path, q):
        os.makedirs(os.path.dirname("/data/" + path), exist_ok=True); con.execute(f"copy ({q}) to '/data/{path}.tmp' {PQ}"); touched.append(path)
    if fresh: write("cards.parquet", f"select * from '{cards}' union all by name select card_id, card, null::varchar rfm, null::int pref_store, null::varchar tier from np")
    # products
    write("products.parquet", """with n as (select retek::int retek, arg_max(name,d) as name, arg_max(brand,d) brand, arg_max(brand_code,d) brand_code, max(supplier) supplier, arg_max(diffusion,d) diffusion, arg_max(axe,d) axe, arg_max(famille,d) famille,
        round(arg_max(paht,d) filter(paht>0),2) unit_cost, min(d) first_sold, max(d) last_sold from px where retek is not null group by 1)
      select retek, coalesce(n.name,o.name) as name, coalesce(n.brand,o.brand) brand, coalesce(n.brand_code,o.brand_code) brand_code, coalesce(n.supplier,o.supplier) supplier, coalesce(n.diffusion,o.diffusion) diffusion, coalesce(n.axe,o.axe) axe,
        coalesce(n.famille,o.famille) famille, coalesce(n.unit_cost,o.unit_cost) unit_cost, least(o.first_sold,n.first_sold) first_sold, greatest(o.last_sold,n.last_sold) last_sold from products o full join n using(retek)""")
    con.execute(f"""create or replace temp table nl as select ticket, d, store::smallint store, card_id::int card_id, retek::int retek, qty::int qty, amt::decimal(9,2) amt,
      case when flag=-1 or amt<0 and qty>=0 then 'discount' when qty<0 then 'return' when amt=0 then 'free' else 'sale' end kind, promo_id, h::tinyint as hour
      from px left join (select card, card_id from '{cards}' where card in (select card from px) union all select card, card_id from np) using(card)""")
    con.execute(f"""create or replace temp table nt as select ticket, min(d) d, min(store)::smallint store, max(card_id) card_id, sum(amt)::decimal(10,2) net, coalesce(sum(amt) filter(brand_code is distinct from 1853),0)::decimal(10,2) net_ex_gc,
      coalesce(sum(amt) filter(kind='sale' and brand_code is distinct from 1853),0)::decimal(10,2) gross, coalesce(sum(qty) filter(kind='sale' and diffusion in {PRODUCT_KINDS}),0)::int units, bool_or(kind='discount') has_promo
      from nl left join read_parquet('/data/products.parquet.tmp') using(retek) group by 1""")
    for m in months:
        q, f = f"select * from nl where strftime(d,'%Y-%m')='{m}'", f"/data/lines/{m}.parquet"
        write(f"lines/{m}.parquet", (f"select * from '{f}' where {keep} union all by name " if f in old["lines"] else "") + q)
    for q in quarters:
        Q = lambda c: f"year({c})||'-Q'||quarter({c})='{q}'"
        f = f"/data/tickets/{q}.parquet"; write(f"tickets/{q}.parquet", (f"select * from '{f}' where {keep} union all by name " if f in old["tickets"] else "") + f"select * from nt where {Q('d')}")
        f = f"/data/ticket_promos/{q}.parquet"; write(f"ticket_promos/{q}.parquet", (f"select * from '{f}' where {keep} union all by name " if f in old["ticket_promos"] else "") + f"select ticket, promo_id, t.d, t.store, sum(p.amt)::decimal(9,2) amt from px p join nt t using(ticket) where promo_id is not null and {Q('t.d')} group by all")
    gone = f"select promo_id, count(distinct ticket) n from read_parquet({old['ticket_promos']}) where not ({keep}) group by 1" if old["ticket_promos"] else "select null::int promo_id, 0 n where false"
    write("promos.parquet", f"""with n as (select promo_id, arg_max(promo,d) promo, min(d) first_used, max(d) last_used, count(distinct ticket) tickets from px where promo_id is not null group by 1), g as ({gone})
      select promo_id, coalesce(n.promo,o.promo) promo, least(o.first_used,n.first_used) first_used, greatest(o.last_used,n.last_used) last_used, coalesce(o.tickets,0)-coalesce(g.n,0)+coalesce(n.tickets,0) tickets from promos o full join n using(promo_id) left join g using(promo_id)""")
    write("daily_store.parquet", f"""select * from daily_store where {keep} union all by name select d, store, sum(net) net, sum(net_ex_gc) net_ex_gc, sum(gross) gross, sum(units)::int units, count(*) filter(net_ex_gc>0)::int paid_tickets, count(*)::int tickets, count(card_id)::int carded_tickets, count(distinct card_id)::int cards from nt group by all""")
    write("daily_brand.parquet", f"""select * from daily_brand where {keep} union all by name select d, store=1050 is_eshop, brand, supplier, axe, famille, diffusion, brand_code, sum(amt)::double net, coalesce(sum(amt) filter(kind='sale'),0)::double gross, coalesce(sum(amt) filter(kind='discount'),0)::double discount,
      coalesce(sum(qty) filter(kind='sale'),0)::int units_sold, coalesce(-sum(qty) filter(kind='return'),0)::int units_returned, sum(case when kind in('sale','return') then qty*unit_cost end)::double as cost from nl left join read_parquet('/data/products.parquet.tmp') using(retek) group by all""")
    write("stores.parquet", "select store, store=1050 is_eshop, min(d) first_day, max(d) last_day, sum(tickets)::bigint tickets, sum(net_ex_gc) net_ex_gc from read_parquet('/data/daily_store.parquet.tmp') group by 1")
    got = con.execute("select min(d), max(d), count(*), sum(net_ex_gc)::double, count(distinct store) from nt").fetchone(); skipped = [str(r[0]) for r in con.execute("select d from day where not take order by 1").fetchall()]
    for p in touched: os.replace(f"/data/{p}.tmp", f"/data/{p}"); _have.add(p)
    for k in ("lines", "tickets", "ticket_promos"): STORE[k] = sorted({*STORE[k], *(p.split("/")[1][:-8] for p in touched if p.startswith(k + "/"))})
    STORE["from"], STORE["to"] = min(STORE["from"], str(got[0])), max(STORE["to"], str(got[1]))
    for t in SMALL: con.execute(f"create or replace view {t} as select * from read_parquet('/data/{t}.parquet')")
    for k, ps in _views.items():
        if ps: _bind(k)
    if fresh and "cards" in {r[0] for r in con.execute("select view_name from duckdb_views()").fetchall()}: con.execute("create or replace view cards as select * from read_parquet('/data/cards.parquet')")
    return {"added": True, "from": str(got[0]), "to": str(got[1]), "tickets": got[2], "net_ex_gc": round(got[3], 2), "stores": got[4], "new_cards": fresh, "days_kept_as_they_were": skipped, "files": touched, "manifest": STORE,
            "weeks": [w for w in (await week_figures(str(got[0]), str(got[1])))]}

async def week_figures(a, b):
    """The figures of the tool's own pages, for every complete week (Monday to Sunday) touching a period."""
    a = pd.Timestamp(a) - pd.Timedelta(days=pd.Timestamp(a).weekday()); b = pd.Timestamp(b) + pd.Timedelta(days=6 - pd.Timestamp(b).weekday()); out = []
    while a <= b:
        d0, d1 = str(a.date()), str((a + pd.Timedelta(days=6)).date()); a += pd.Timedelta(days=7)
        if con.execute(f"select count(distinct d) from daily_store where d between date '{d0}' and date '{d1}'").fetchone()[0] < 7: continue
        for t in ("lines", "tickets"): await need(t, d0, d1)
        S, T = f"sales where d between date '{d0}' and date '{d1}'", f"tickets where d between date '{d0}' and date '{d1}'"
        q = lambda s: [[_cell(float(v) if hasattr(v, "as_tuple") else v) for v in r] for r in con.execute(s).fetchall()]
        R = lambda rows, k=1: [r[:k] + [None if v is None else round(v) if not isinstance(v, str) else v for v in r[k:]] for r in rows]
        disc = "sum(amt) filter(kind='discount')"; iso = pd.Timestamp(d0).isocalendar()
        def dims(only, line): return {
            "channel": R(q(f"select case when t.store=1050 then 'E-shop' else 'Stores' end, sum(net), sum(g), sum(x), count(*), count(distinct t.store), count(card_id) from (select ticket, sum(amt) filter(kind='sale') g, {disc} x from {S} group by 1) s join (select * from {T} and {only}) t using(ticket) group by 1")),
            "category": R(q(f"select axe, sum(amt), sum(amt) filter(kind='sale'), {disc} from {S} and is_product and {line} group by 1")),
            "brand": R(q(f"select brand, sum(amt), sum(amt) filter(kind='sale'), {disc}, sum(amt) filter(store=1050) from {S} and is_product and {line} group by 1")),
            "store": R(q(f"select store, sum(net), count(*) from {T} and store<>1050 and {only} group by 1"))}
        out.append({"w": f"{iso[0]}-W{iso[1]:02d}", "d0": d0, "d1": d1, **dims("true", "true"), "like": dims("has_promo", f"ticket in (select ticket from {T} and has_promo)"),
            "daily": R(q(f"select d, sum(net), coalesce(sum(net) filter(t.store=1050),0), count(*), sum(g), coalesce(sum(x),0), coalesce(sum(net) filter(has_promo),0), count(*) filter(has_promo) from (select ticket, sum(amt) filter(kind='sale') g, {disc} x from {S} group by 1) s join (select * from {T}) t using(ticket) group by 1 order by 1")),
            "promos": R(q(f"select any_value(promo), count(distinct ticket), sum(amt) from (select * from {S} and kind='discount' and promo_id is not null) join promos using(promo_id) group by promo_id order by 3 limit 25")),
            "products": R(q(f"select any_value(name), any_value(brand), sum(qty), sum(amt) from {S} and is_product and kind in ('sale','discount') group by retek order by 4 desc limit 20"), 2)})
    return out
