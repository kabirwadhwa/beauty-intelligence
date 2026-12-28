"""Packs what the page needs to start into three files, so it starts with a handful of reads. Run after any change to the handbook, kit.py, the packages or the data.
usage: python3 pack.py EMPLOYEE_FOLDER"""
import hashlib, json, os, sys
root = sys.argv[1].rstrip("/"); out = f"{root}/page"; os.makedirs(out, exist_ok=True)
CORE = ["numpy", "pandas", "duckdb", "openpyxl", "python-pptx", "python-docx", "pypdf", "xlrd", "python-calamine"]
raw = lambda p: open(f"{root}/{p}", "rb").read()

def pack(name, parts):
    """4 bytes: length of the index. Then the index {name: [start, length]} as JSON. Then the files."""
    idx, at = {}, 0
    for k, b in parts.items(): idx[k] = [at, len(b)]; at += len(b)
    head = json.dumps(idx).encode(); blob = len(head).to_bytes(4, "little") + head + b"".join(parts.values())
    open(f"{out}/{name}.tmp", "wb").write(blob); os.replace(f"{out}/{name}.tmp", f"{out}/{name}")
    return {"size": len(blob), "id": hashlib.sha256(blob).hexdigest()[:12]}

wheels = json.loads(raw("runtime/wheels.json")); names = []
def add(n):
    if n not in names: names.append(n); [add(x) for x in wheels[n].get("needs") or []]
for n in CORE: add(n)
engine = pack("engine.bin", {"pyodide.asm.wasm": raw("runtime/pyodide.asm.wasm"), "python_stdlib.zip": raw("runtime/python_stdlib.zip"), **{"wheels/" + wheels[n]["file"]: raw("runtime/wheels/" + wheels[n]["file"]) for n in names}})
base = pack("base.bin", {t + ".parquet": raw(f"data/{t}.parquet") for t in ("products", "promos", "stores", "daily_store", "daily_brand", "product_facts", "market_prices")})
info = {"manifest": json.loads(raw("data/manifest.json")), "core": CORE, "engine": engine, "base": base,
        "sizes": {k: {p: os.path.getsize(f"{root}/data/{k}/{p}.parquet") for p in json.loads(raw("data/manifest.json"))[k]} for k in ("lines", "tickets", "ticket_promos")}}
print(pack("start.bin", {"info.json": json.dumps(info).encode(), "handbook.md": raw("handbook.md"), "kit.py": raw("runtime/kit.py"), "wheels.json": raw("runtime/wheels.json")}), engine, base)
