# The tool's pages

Static ES modules, no build step. Published as a private claude.ai artifact.

- `js/main.js`: sections, tabs, search. `js/ui.js`: the one layout every page uses (header, up to 4 figures, one chart, up to 3 actions, one table).
- `js/views/`: one file per page. `js/weeks.js`: weekly sales, including weeks added from a new till file.
- `js/map/parts.js`: everything on the Company map (`js/views/map.js`), with the state and source of each part. Update it when a link is built.
- `js/views/company.js`, `company.css`: the Control room. Twelve departments: what is happening, what can be done, how it runs, what is missing. Decisions are kept in the `decisions` collection. Its extra figures come from `data/company.json`, made by `../kor/company.py`.
- `js/kor/`: Ask KOR. The model writes Python and SQL, which run in the browser (`worker.js`, Pyodide and DuckDB) on the ticket store. `till.js` reads a Power BI till extract as a stream.
- Not in this repo: `data/` (business figures) and `vendor/` (Pyodide 314, `formula.min.js` from fast-formula-parser, `ssf.js`). Both live in the project files.

`../kor/kit.py` is the Python side of Ask KOR (data access, Excel and PowerPoint helpers, adding a till file). `../kor/pack.py` packs it with the small tables into the three files the page starts from. The handbook of report definitions stays in the project files, because it holds business information.
