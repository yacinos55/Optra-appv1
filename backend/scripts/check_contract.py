#!/usr/bin/env python3
"""
Static route-contract check (needs NO third-party packages).

Parses the backend's route decorators (with their router prefixes and the
mount prefixes in app/main.py) and the frontend's two api.js clients, then
verifies that every API call the frontend makes lands on a route the backend
actually serves, with the right HTTP method.

    python scripts/check_contract.py
"""
from __future__ import annotations

import ast
import re
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parent.parent
FRONTEND = BACKEND.parent / "frontend" / "src" / "modules"

# (router file, mount prefix it must be mounted under in app/main.py)
ROUTER_FILES = [
    (BACKEND / "app/optimize/routers/models_router.py", "/api/optimize"),
    (BACKEND / "app/optimize/routers/optimize_router.py", "/api/optimize"),
    (BACKEND / "app/optimize/routers/scenarios_router.py", "/api/optimize"),
    (BACKEND / "app/analytics/router.py", "/api/analytics"),
]
HTTP_METHODS = {"get", "post", "put", "delete", "patch"}


def norm(path: str) -> str:
    """Normalise path params: {model_id} / ${modelId} -> {}"""
    path = re.sub(r"\$\{[^}]*\}", "{}", path)
    path = re.sub(r"\{[^}]*\}", "{}", path)
    return path.rstrip("/") or "/"


def routes_in(tree: ast.AST, var: str) -> list[tuple[str, str]]:
    found = []
    for node in ast.walk(tree):
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
            for dec in node.decorator_list:
                if (
                    isinstance(dec, ast.Call)
                    and isinstance(dec.func, ast.Attribute)
                    and isinstance(dec.func.value, ast.Name)
                    and dec.func.value.id == var
                    and dec.func.attr in HTTP_METHODS
                    and dec.args
                    and isinstance(dec.args[0], ast.Constant)
                ):
                    found.append((dec.func.attr.upper(), dec.args[0].value))
    return found


def router_prefix(tree: ast.AST) -> str:
    for node in ast.walk(tree):
        if (
            isinstance(node, ast.Call)
            and getattr(node.func, "id", "") == "APIRouter"
        ):
            for kw in node.keywords:
                if kw.arg == "prefix" and isinstance(kw.value, ast.Constant):
                    return kw.value.value
    return ""


def backend_routes() -> set[tuple[str, str]]:
    main_src = (BACKEND / "app/main.py").read_text()
    routes: set[tuple[str, str]] = set()
    for file, mount in ROUTER_FILES:
        if f'prefix="{mount}"' not in main_src:
            sys.exit(f"FAIL: app/main.py does not mount anything with prefix={mount!r}")
        tree = ast.parse(file.read_text())
        pfx = router_prefix(tree)
        for method, path in routes_in(tree, "router"):
            routes.add((method, norm(mount + pfx + path)))
    # routes declared directly on the app in main.py
    for method, path in routes_in(ast.parse(main_src), "app"):
        routes.add((method, norm(path)))
    return routes


def frontend_calls(api_js: Path) -> list[tuple[str, str]]:
    src = api_js.read_text()
    base_line = re.search(r"const BASE\s*=\s*(.+);", src)
    if not base_line:
        sys.exit(f"FAIL: no `const BASE` in {api_js}")
    base_m = re.search(r"(/api/[A-Za-z0-9_/-]+)", base_line.group(1))
    if not base_m:
        sys.exit(f"FAIL: BASE in {api_js} is not under /api/<module>: {base_line.group(1)}")
    base = base_m.group(1)

    # each call: request("<path>" ...)  -- the function definition has no quote after "(" so it is skipped
    starts = [m for m in re.finditer(r"request\(\s*([`\"'])(.*?)\1", src)]
    calls = []
    for i, m in enumerate(starts):
        seg_end = starts[i + 1].start() if i + 1 < len(starts) else len(src)
        seg = src[m.start():seg_end]
        method_m = re.search(r"method:\s*[\"'](\w+)[\"']", seg)
        method = (method_m.group(1) if method_m else "GET").upper()
        path = m.group(2).split("?")[0]
        calls.append((method, norm(base + path)))
    return calls


def matches(call_path: str, route_path: str) -> bool:
    a, b = call_path.split("/"), route_path.split("/")
    return len(a) == len(b) and all(x == y or y == "{}" for x, y in zip(a, b))


def main() -> None:
    routes = backend_routes()
    print(f"backend routes discovered: {len(routes)}")
    ok = True
    used: set[tuple[str, str]] = set()
    for module in ("optimize", "analytics"):
        api_js = FRONTEND / module / "lib" / "api.js"
        calls = frontend_calls(api_js)
        print(f"\n{module}: {len(calls)} frontend calls ({api_js.relative_to(BACKEND.parent)})")
        for method, path in calls:
            hit = next((r for r in routes if r[0] == method and matches(path, r[1])), None)
            if hit:
                used.add(hit)
                print(f"  ok    {method:6s} {path}")
            else:
                ok = False
                print(f"  FAIL  {method:6s} {path}   <- no matching backend route")
    unused = sorted(routes - used)
    print("\nbackend routes the UI does not call (informational):")
    for method, path in unused:
        print(f"        {method:6s} {path}")
    if not ok:
        sys.exit("\nCONTRACT CHECK FAILED")
    print("\nCONTRACT CHECK PASSED: every frontend API call maps to a real backend route.")


if __name__ == "__main__":
    main()
