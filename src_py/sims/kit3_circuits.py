from dataclasses import dataclass, field
from core.canvas_bridge import CanvasBridge, Viewport
from core.ui_state import UiState, ViewMode


@dataclass
class CircuitSim:
    preset: str = "k3-1"
    emf_v: float = 6.0
    switch_closed: bool = True
    r1_ohm: float = 10.0
    r2_ohm: float = 5.0
    rheostat_ohm: float = 8.0
    parallel_mode: bool = False
    wires: list[tuple[str, str]] = field(default_factory=list)

    def solve(self) -> tuple[float, float, float]:
        if not self.switch_closed:
            return 0.0, 0.0, 0.0
        if self.parallel_mode:
            r_pair = (self.r1_ohm * self.r2_ohm) / max(self.r1_ohm + self.r2_ohm, 1e-6)
        else:
            r_pair = self.r1_ohm + self.r2_ohm
        r_total = max(r_pair + self.rheostat_ohm, 1e-6)
        current_a = self.emf_v / r_total
        u_pair_v = current_a * r_pair
        return current_a, u_pair_v, r_total

    def step(self, dt: float) -> None:
        pass

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        i_a, u_v, r_eq = self.solve()
        if ui.view_mode == ViewMode.SCHEMA:
            canvas.rect(80, 70, 260, 120, stroke=fg_col, lw=2)
            canvas.rect(140, 58, 52, 24, fill=bg, stroke=fg_col, lw=2)
            canvas.circle(260, 70, 14, fill=bg, stroke="#ef4444", lw=2)
            canvas.text("A", 256, 74, "#ef4444", 12)
        else:
            canvas.rect(70, 80, 70, 44, fill="#1e293b", stroke=fg_col)
            canvas.rect(180, 80, 70, 44, fill="#334155", stroke=fg_col)
            canvas.line(140, 102, 180, 102, "#eab308", 3.0)

        canvas.text(
            f"[{self.preset}] I = {i_a:.3f} А | U = {u_v:.2f} В | R_экв = {r_eq:.1f} Ом",
            20, 28, fg_col, 13
        )