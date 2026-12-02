from __future__ import annotations

import ast
import datetime as dt
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC_PY = ROOT / "src_py"
DIST_JS = ROOT / "dist_js"
MAPS_DIR = DIST_JS / "maps"


class MiniPyToJs(ast.NodeVisitor):
    """Лёгкий AST-транспилятор подмножества Python -> JS с учётом номеров строк."""

    def __init__(self, source_name: str) -> None:
        self.source_name = source_name
        self.lines: list[str] = []
        self.indent = 0
        self.mappings: list[tuple[int, int, int]] = []  # (js_line_0, py_line_0, py_col_0)

    def _emit(self, code: str, py_lineno: int | None = None, py_col: int = 0) -> None:
        js_line = len(self.lines)
        prefix = "  " * self.indent
        self.lines.append(f"{prefix}{code}")
        if py_lineno is not None and py_lineno > 0:
            self.mappings.append((js_line, py_lineno - 1, py_col))

    def compile_module(self, tree: ast.Module) -> str:
        for node in tree.body:
            self.visit(node)
        return "\n".join(self.lines)

    def visit_Import(self, node: ast.Import) -> None:
        pass

    def visit_ImportFrom(self, node: ast.ImportFrom) -> None:
        pass

    def visit_ClassDef(self, node: ast.ClassDef) -> None:
        base_expr = ""
        if node.bases:
            b = self.expr(node.bases[0])
            if b != "object":
                base_expr = f" extends {b}"
        self._emit(f"class {node.name}{base_expr} {{", node.lineno, node.col_offset)
        self.indent += 1

        defaults: list[tuple[str, str]] = []
        methods: list[ast.FunctionDef] = []

        for item in node.body:
            if isinstance(item, ast.AnnAssign) and isinstance(item.target, ast.Name):
                val = self.expr(item.value) if item.value is not None else "null"
                defaults.append((item.target.id, val))
            elif isinstance(item, ast.Assign):
                val = self.expr(item.value)
                for t in item.targets:
                    if isinstance(t, ast.Name):
                        defaults.append((t.id, val))
            elif isinstance(item, ast.FunctionDef):
                methods.append(item)

        has_init = any(m.name == "__init__" for m in methods)
        if defaults and not has_init:
            self._emit("constructor(opts = {}) {", node.lineno, node.col_offset)
            self.indent += 1
            if base_expr:
                self._emit("super();")
            for k, v in defaults:
                self._emit(f"this.{k} = opts.{k} !== undefined ? opts.{k} : {v};")
            self.indent -= 1
            self._emit("}")

        for m in methods:
            self.visit_FunctionDef(m, is_method=True)

        self.indent -= 1
        self._emit("}")

    def visit_FunctionDef(self, node: ast.FunctionDef, is_method: bool = False) -> None:
        args = [a.arg for a in node.args.args if a.arg != "self"]
        name = "constructor" if (is_method and node.name == "__init__") else node.name
        prefix = "" if is_method else "function "
        self._emit(f"{prefix}{name}({', '.join(args)}) {{", node.lineno, node.col_offset)
        self.indent += 1
        for stmt in node.body:
            self.visit(stmt)
        self.indent -= 1
        self._emit("}")

    def visit_Return(self, node: ast.Return) -> None:
        if node.value is None:
            self._emit("return;", node.lineno, node.col_offset)
        else:
            self._emit(f"return {self.expr(node.value)};", node.lineno, node.col_offset)

    def visit_If(self, node: ast.If) -> None:
        self._emit(f"if ({self.expr(node.test)}) {{", node.lineno, node.col_offset)
        self.indent += 1
        for s in node.body:
            self.visit(s)
        self.indent -= 1

        cur_orelse = node.orelse
        while len(cur_orelse) == 1 and isinstance(cur_orelse[0], ast.If):
            elif_node = cur_orelse[0]
            self._emit(f"}} else if ({self.expr(elif_node.test)}) {{", elif_node.lineno, elif_node.col_offset)
            self.indent += 1
            for s in elif_node.body:
                self.visit(s)
            self.indent -= 1
            cur_orelse = elif_node.orelse

        if cur_orelse:
            self._emit("} else {")
            self.indent += 1
            for s in cur_orelse:
                self.visit(s)
            self.indent -= 1
        self._emit("}")

    def visit_While(self, node: ast.While) -> None:
        self._emit(f"while ({self.expr(node.test)}) {{", node.lineno, node.col_offset)
        self.indent += 1
        for s in node.body:
            self.visit(s)
        self.indent -= 1
        self._emit("}")

    def visit_For(self, node: ast.For) -> None:
        target = self.expr(node.target)
        if (
            isinstance(node.iter, ast.Call)
            and isinstance(node.iter.func, ast.Name)
            and node.iter.func.id == "range"
        ):
            args = [self.expr(a) for a in node.iter.args]
            start = args[0] if len(args) >= 2 else "0"
            stop = args[1] if len(args) >= 2 else args[0]
            step = args[2] if len(args) >= 3 else "1"
            self._emit(
                f"for (let {target} = {start}; {target} < {stop}; {target} += {step}) {{",
                node.lineno,
                node.col_offset,
            )
        else:
            self._emit(
                f"for (const {target} of {self.expr(node.iter)}) {{",
                node.lineno,
                node.col_offset,
            )
        self.indent += 1
        for s in node.body:
            self.visit(s)
        self.indent -= 1
        self._emit("}")

    def visit_Assign(self, node: ast.Assign) -> None:
        rhs = self.expr(node.value)
        for t in node.targets:
            lhs = self.expr(t)
            kw = "" if ("." in lhs or "[" in lhs) else "let "
            self._emit(f"{kw}{lhs} = {rhs};", node.lineno, node.col_offset)

    def visit_AnnAssign(self, node: ast.AnnAssign) -> None:
        if node.target is None or node.value is None:
            return
        lhs = self.expr(node.target)
        rhs = self.expr(node.value)
        kw = "" if ("." in lhs or "[" in lhs) else "let "
        self._emit(f"{kw}{lhs} = {rhs};", node.lineno, node.col_offset)

    def visit_AugAssign(self, node: ast.AugAssign) -> None:
        lhs = self.expr(node.target)
        rhs = self.expr(node.value)
        op = self.binop_sym(node.op)
        self._emit(f"{lhs} {op}= {rhs};", node.lineno, node.col_offset)

    def visit_Expr(self, node: ast.Expr) -> None:
        if isinstance(node.value, ast.Constant) and isinstance(node.value.value, str):
            return
        self._emit(f"{self.expr(node.value)};", node.lineno, node.col_offset)

    def visit_Pass(self, node: ast.Pass) -> None:
        pass

    def binop_sym(self, op: ast.operator) -> str:
        mapping = {
            ast.Add: "+",
            ast.Sub: "-",
            ast.Mult: "*",
            ast.Div: "/",
            ast.Mod: "%",
            ast.BitOr: "|",
            ast.BitAnd: "&",
        }
        return mapping.get(type(op), "+")

    def expr(self, node: ast.AST | None) -> str:
        if node is None:
            return "null"
        if isinstance(node, ast.Constant):
            if isinstance(node.value, bool):
                return "true" if node.value else "false"
            if isinstance(node.value, str):
                return json.dumps(node.value, ensure_ascii=False)
            if node.value is None:
                return "null"
            return repr(node.value)
        if isinstance(node, ast.Name):
            if node.id == "self":
                return "this"
            if node.id == "True":
                return "true"
            if node.id == "False":
                return "false"
            if node.id == "None":
                return "null"
            return node.id
        if isinstance(node, ast.Attribute):
            val = self.expr(node.value)
            if val == "math":
                math_map = {
                    "pi": "Math.PI",
                    "e": "Math.E",
                    "inf": "Infinity",
                    "sin": "Math.sin",
                    "cos": "Math.cos",
                    "exp": "Math.exp",
                    "sqrt": "Math.sqrt",
                    "radians": "(deg) => deg * Math.PI / 180",
                    "isfinite": "Number.isFinite",
                }
                return math_map.get(node.attr, f"Math.{node.attr}")
            return f"{val}.{node.attr}"
        if isinstance(node, ast.Subscript):
            return f"{self.expr(node.value)}[{self.expr(node.slice)}]"
        if isinstance(node, ast.Tuple):
            return f"[{', '.join(self.expr(e) for e in node.elts)}]"
        if isinstance(node, ast.List):
            return f"[{', '.join(self.expr(e) for e in node.elts)}]"
        if isinstance(node, ast.Dict):
            pairs = [
                f"{self.expr(k)}: {self.expr(v)}"
                for k, v in zip(node.keys, node.values)
                if k is not None
            ]
            return f"{{{', '.join(pairs)}}}"
        if isinstance(node, ast.UnaryOp):
            operand = self.expr(node.operand)
            if isinstance(node.op, ast.Not):
                return f"!({operand})"
            if isinstance(node.op, ast.USub):
                return f"-({operand})"
            if isinstance(node.op, ast.UAdd):
                return f"+({operand})"
        if isinstance(node, ast.BoolOp):
            joiner = " && " if isinstance(node.op, ast.And) else " || "
            return "(" + joiner.join(self.expr(v) for v in node.values) + ")"
        if isinstance(node, ast.Compare):
            left = self.expr(node.left)
            parts = [left]
            cmp_map = {
                ast.Eq: "===",
                ast.NotEq: "!==",
                ast.Lt: "<",
                ast.LtE: "<=",
                ast.Gt: ">",
                ast.GtE: ">=",
                ast.Is: "===",
                ast.IsNot: "!==",
            }
            for op, comp in zip(node.ops, node.comparators):
                parts.append(cmp_map.get(type(op), "==="))
                parts.append(self.expr(comp))
            return "(" + " ".join(parts) + ")"
        if isinstance(node, ast.BinOp):
            l = self.expr(node.left)
            r = self.expr(node.right)
            if isinstance(node.op, ast.Pow):
                return f"Math.pow({l}, {r})"
            if isinstance(node.op, ast.FloorDiv):
                return f"Math.trunc({l} / {r})"
            return f"({l} {self.binop_sym(node.op)} {r})"
        if isinstance(node, ast.IfExp):
            return f"({self.expr(node.test)} ? {self.expr(node.body)} : {self.expr(node.orelse)})"
        if isinstance(node, ast.JoinedStr):
            parts: list[str] = []
            for v in node.values:
                if isinstance(v, ast.Constant):
                    parts.append(str(v.value).replace("`", "\\`"))
                elif isinstance(v, ast.FormattedValue):
                    inner = self.expr(v.value)
                    if v.format_spec:
                        spec = "".join(
                            c.value for c in v.format_spec.values if isinstance(c, ast.Constant)
                        )
                        if spec.endswith("f") and spec.startswith("."):
                            digits = spec[1:-1] or "2"
                            inner = f"Number({inner}).toFixed({digits})"
                    parts.append(f"${{{inner}}}")
            return "`" + "".join(parts) + "`"
        if isinstance(node, ast.Call):
            fn = self.expr(node.func)
            args = [self.expr(a) for a in node.args]
            if fn == "max":
                return f"Math.max({', '.join(args)})"
            if fn == "min":
                return f"Math.min({', '.join(args)})"
            if fn == "abs":
                return f"Math.abs({', '.join(args)})"
            return f"{fn}({', '.join(args)})"
        return "/* unsupported */ null"


def encode_vlq(value: int) -> str:
    chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
    vlq = (value << 1) + 1 if value < 0 else value << 1
    out = []
    while True:
        digit = vlq & 31
        vlq >>= 5
        if vlq > 0:
            digit |= 32
        out.append(chars[digit])
        if vlq <= 0:
            break
    return "".join(out)


def build_source_map(
    js_filename: str,
    source_rel: str,
    source_text: str,
    mappings: list[tuple[int, int, int]],
    header_lines: int,
) -> str:
    by_line: dict[int, list[tuple[int, int]]] = {}
    for js_l, py_l, py_c in mappings:
        by_line.setdefault(js_l + header_lines, []).append((py_l, py_c))

    max_line = max(by_line.keys(), default=0)
    groups: list[str] = []
    prev_gen_col = 0
    prev_src_line = 0
    prev_src_col = 0

    for line_idx in range(max_line + 1):
        items = by_line.get(line_idx, [])
        prev_gen_col = 0
        if not items:
            groups.append("")
            continue
        segs = []
        for py_l, py_c in items:
            gen_col = 0
            seg = (
                encode_vlq(gen_col - prev_gen_col)
                + encode_vlq(0)
                + encode_vlq(py_l - prev_src_line)
                + encode_vlq(py_c - prev_src_col)
            )
            segs.append(seg)
            prev_gen_col = gen_col
            prev_src_line = py_l
            prev_src_col = py_c
        groups.append(",".join(segs))

    smap = {
        "version": 3,
        "file": js_filename,
        "sourceRoot": "../",
        "sources": [source_rel],
        "sourcesContent": [source_text],
        "names": [],
        "mappings": ";".join(groups),
    }
    return json.dumps(smap, ensure_ascii=False, indent=2)


def compile_file(py_path: Path, out_js_path: Path, compiler_label: str) -> None:
    rel_src = py_path.relative_to(ROOT).as_posix()
    source_text = py_path.read_text(encoding="utf-8")
    tree = ast.parse(source_text, filename=rel_src)

    compiler = MiniPyToJs(rel_src)
    body_js = compiler.compile_module(tree)

    timestamp = dt.datetime.now(dt.timezone.utc).isoformat()
    map_rel = f"maps/{out_js_path.name}.map"
    header = [
        "// GENERATED FILE — DO NOT EDIT DIRECTLY",
        f"// Source: {rel_src}",
        f"// Compiler: {compiler_label}",
        f"// Build UTC: {timestamp}",
        "",
    ]
    footer = f"\n//# sourceMappingURL={map_rel}\n"

    out_js_path.parent.mkdir(parents=True, exist_ok=True)
    MAPS_DIR.mkdir(parents=True, exist_ok=True)

    out_js_path.write_text("\n".join(header) + body_js + footer, encoding="utf-8")
    smap_text = build_source_map(
        js_filename=out_js_path.name,
        source_rel=rel_src,
        source_text=source_text,
        mappings=compiler.mappings,
        header_lines=len(header),
    )
    (MAPS_DIR / f"{out_js_path.name}.map").write_text(smap_text, encoding="utf-8")


def run_transcrypt_if_available() -> bool:
    if shutil.which("transcrypt") is None:
        return False
    cmd = ["transcrypt", "-b", "-m", "-n", "-od", str(DIST_JS), str(SRC_PY / "browser_bridge.py")]
    res = subprocess.run(cmd, cwd=ROOT, check=False)
    return res.returncode == 0


def main() -> None:
    if DIST_JS.exists():
        shutil.rmtree(DIST_JS)
    DIST_JS.mkdir(parents=True, exist_ok=True)

    used_transcrypt = run_transcrypt_if_available()
    label = "Transcrypt (-b -m -n)" if used_transcrypt else "MiniPyToJs AST compiler (Python stdlib)"

    name_map = {
        "core/ui_state.py": "ui-state.js",
        "core/canvas_bridge.py": "canvas-bridge.js",
        "sims/kit1_buoyancy.py": "sim-kit1-3d.js",
        "sims/kit2_spring_friction.py": "sim-kit2-3d.js",
        "sims/kit3_circuits.py": "sim-kit3-3d.js",
        "sims/kit4_optics.py": "sim-kit4-3d.js",
        "sims/kit5_kinematics_pendulum.py": "sim-kit5-3d.js",
        "sims/kit6_simple_machines.py": "sim-kit6-3d.js",
        "sims/kit7_calorimeter.py": "sim-kit7-3d.js",
    }

    for src_rel, out_name in name_map.items():
        py_file = SRC_PY / src_rel
        if py_file.exists():
            compile_file(py_file, DIST_JS / out_name, label)

    browser_runtime = """// GENERATED RUNTIME ADAPTER FOR DOM / CANVAS 2D / LOCALSTORAGE
class DomCanvasBridge {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = canvasEl.getContext("2d");
  }
  clear(width, height, bg) {
    this.ctx.save();
    this.ctx.fillStyle = bg;
    this.ctx.fillRect(0, 0, width, height);
    this.ctx.restore();
  }
  rect(x, y, w, h, fill = "", stroke = "", lw = 1.0) {
    this.ctx.save();
    this.ctx.lineWidth = lw;
    if (fill) {
      this.ctx.fillStyle = fill;
      this.ctx.fillRect(x, y, w, h);
    }
    if (stroke) {
      this.ctx.strokeStyle = stroke;
      this.ctx.strokeRect(x, y, w, h);
    }
    this.ctx.restore();
  }
  line(x1, y1, x2, y2, color, lw = 1.5, dashed = false) {
    this.ctx.save();
    this.ctx.strokeStyle = color;
    this.ctx.lineWidth = lw;
    if (dashed) this.ctx.setLineDash([6, 4]);
    this.ctx.beginPath();
    this.ctx.moveTo(x1, y1);
    this.ctx.lineTo(x2, y2);
    this.ctx.stroke();
    this.ctx.restore();
  }
  circle(x, y, r, fill = "", stroke = "", lw = 1.0) {
    this.ctx.save();
    this.ctx.lineWidth = lw;
    this.ctx.beginPath();
    this.ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill) {
      this.ctx.fillStyle = fill;
      this.ctx.fill();
    }
    if (stroke) {
      this.ctx.strokeStyle = stroke;
      this.ctx.stroke();
    }
    this.ctx.restore();
  }
  text(content, x, y, color, size = 12) {
    this.ctx.save();
    this.ctx.fillStyle = color;
    this.ctx.font = `${size}px system-ui, -apple-system, sans-serif`;
    this.ctx.fillText(content, x, y);
    this.ctx.restore();
  }
}

function bindUiStorage(uiState) {
  const savedTheme = window.localStorage.getItem("theme");
  const savedView = window.localStorage.getItem("viewMode");
  if (savedTheme === "dark" || savedTheme === "light") uiState.theme = savedTheme;
  if (savedView === "interactive" || savedView === "schema") uiState.view_mode = savedView;

  document.documentElement.dataset.theme = uiState.theme;
  document.documentElement.dataset.viewMode = uiState.view_mode;

  window.addEventListener("themechange", (e) => {
    if (e.detail && e.detail.theme) {
      uiState.theme = e.detail.theme;
      window.localStorage.setItem("theme", uiState.theme);
      document.documentElement.dataset.theme = uiState.theme;
    }
  });

  window.addEventListener("viewmodechange", (e) => {
    if (e.detail && e.detail.viewMode) {
      uiState.view_mode = e.detail.viewMode;
      window.localStorage.setItem("viewMode", uiState.view_mode);
      document.documentElement.dataset.viewMode = uiState.view_mode;
    }
  });
}

window.PySimRuntime = { DomCanvasBridge, bindUiStorage };
"""
    (DIST_JS / "runtime-bridge.js").write_text(browser_runtime, encoding="utf-8")
    print(f"Done ({label}). Output -> {DIST_JS}")


if __name__ == "__main__":
    main()