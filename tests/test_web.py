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
        for name in (n.strip() for n in names.split(",")):
            assert re.search(rf"export (?:async )?(?:const|let|function) {re.escape(name)}(?![\w$])", source) \
                or re.search(rf"export const [^;\n]*(?<![\w$]){re.escape(name)} =", source), f"{name} from {target}"


@pytest.mark.parametrize("path", JS, ids=lambda p: p.stem)
def test_elements_exist(path):
    text = path.read_text()
    for ident in set(re.findall(r"\$\('#([a-z][\w-]*)[' ]", text)):
        assert f'id="{ident}"' in HTML or ident.endswith("-"), ident


def test_every_page_has_a_module():
    pages = re.findall(r'data-v="(\w+)">[^<]+</a>', HTML)
    assert len(pages) == 10
    for page in pages:
        assert f'id="v-{page}"' in HTML
        assert (WEB / "js/views" / ({"purchase": "sales"}.get(page, page) + ".js")).exists()
