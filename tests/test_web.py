"""The web app has no build step, so these checks catch what a bundler would: syntax, imports and missing elements."""
import re
import shutil
import subprocess
from pathlib import Path

import pytest

WEB = Path(__file__).parents[1] / "web"
JS = sorted(WEB.glob("js/**/*.js"))
HTML = (WEB / "index.html").read_text()


@pytest.mark.skipif(not shutil.which("node"), reason="node is not installed")
@pytest.mark.parametrize("path", JS, ids=lambda p: p.stem)
def test_syntax(path):
    r = subprocess.run(["node", "--input-type=module", "--check"], input=path.read_text(), text=True, capture_output=True)
    assert r.returncode == 0, r.stderr


@pytest.mark.parametrize("path", JS, ids=lambda p: p.stem)
def test_imports_exist(path):
    for names, target in re.findall(r"import \{([^}]+)\} from '([^']+)'", path.read_text()):
        source = (path.parent / target).resolve().read_text()
        for name in (n.strip().split(" as ")[0] for n in names.split(",")):
            assert re.search(rf"export (?:async )?(?:const|let|function) {re.escape(name)}(?![\w$])", source) \
                or re.search(rf"export const [^;\n]*(?<![\w$]){re.escape(name)} =", source) \
                or any(name in re.split(r"[\s,]+", block) for block in re.findall(r"export \{([^}]*)\}", source)), f"{name} from {target}"


MAIN = (WEB / "js/main.js").read_text()
PAGES = {key: (menu, module) for key, menu, module in re.findall(r"'?([\w-]+)'?: \['(\w+)', '[^']+', '(\w+)'\]", MAIN)}


@pytest.mark.parametrize("path", JS, ids=lambda p: p.stem)
def test_elements_exist(path):
    """An element is in the page, made by the shell (one section per page), or made by the module that looks for it."""
    text = path.read_text()
    made = set(re.findall(r"id(?:=\"|: ')([a-z][\w-]*)[\"']", HTML + MAIN + text)) | set(re.findall(r"field\('[^']+', '([\w-]+)'", text)) | {f"v-{page}" for page in PAGES}
    for ident in set(re.findall(r"\$\('#([a-z][\w-]*)[' ]", text)):
        assert ident in made or ident.endswith("-"), ident


def test_every_page_has_a_module():
    assert len(PAGES) == 15
    for menu, module in PAGES.values():
        assert menu in PAGES
        assert (WEB / "js/views" / f"{module}.js").exists()


def test_every_link_leads_to_a_page():
    menu = re.findall(r'data-v="([\w-]+)"', HTML)
    assert set(menu) == {m for m, _ in PAGES.values()}
    old = re.search(r"const OLD = \{(.*?)\};", MAIN, re.S).group(1)
    assert set(re.findall(r": '([\w-]+)'", old)) <= set(PAGES)
