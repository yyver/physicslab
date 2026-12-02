from dataclasses import dataclass
import math
from core.canvas_bridge import CanvasBridge, Viewport
from core.ui_state import UiState, ViewMode


@dataclass
class SimpleMachinesSim:
    machine: str = "lever"  # "lever" | "fixed_pulley" | "movable_pulley" | "inclined_plane"
    gravity: float = 9.81
    load_mass_kg: float = 1.0
    lift_h_m: float = 0.20

    arm_left_m: float = 0.30
    arm_right_m: float = 0.15
    plane_len_m: float = 0.80
    mu: float = 0.12

    def compute(self) -> tuple[float, float, float, float, float]:
        weight = self.load_mass_kg * self.gravity
        a_useful = weight * self.lift_h_m

        if self.machine == "lever":
            f_pull = weight * (self.arm_right_m / max(self.arm_left_m, 1e-6))
            s_pull = self.lift_h_m * (self.arm_left_m / max(self.arm_right_m, 1e-6))
        elif self.machine == "fixed_pulley":
            f_pull = weight * 1.04
            s_pull = self.lift_h_m
        elif self.machine == "movable_pulley":
            f_pull = weight * 0.54
            s_pull = self.lift_h_m * 2.0
        else:
            sin_a = min(1.0, self.lift_h_m / max(self.plane_len_m, 1e-6))
            cos_a = math.sqrt(max(0.0, 1.0 - sin_a * sin_a))
            f_pull = weight * (sin_a + self.mu * cos_a)
            s_pull = self.plane_len_m

        a_spent = max(f_pull * s_pull, 1e-6)
        eta = min(1.0, a_useful / a_spent)
        return f_pull, s_pull, a_useful, a_spent, eta

    def step(self, dt: float) -> None:
        pass

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        f_pull, s_pull, a_u, a_s, eta = self.compute()
        cx, cy = vp.width * 0.5, vp.height * 0.55

        if self.machine == "lever":
            canvas.line(cx - 140, cy, cx + 140, cy, fg_col, 4.0)
            canvas.circle(cx, cy + 8, 8, fill="#f59e0b", stroke=fg_col)
        elif self.machine in ("fixed_pulley", "movable_pulley"):
            canvas.circle(cx, cy - 45, 22, stroke=fg_col, lw=3.0)
            canvas.line(cx - 22, cy - 45, cx - 22, cy + 50, "#64748b", 2.0)
            canvas.line(cx + 22, cy - 45, cx + 22, cy + 50, "#64748b", 2.0)
        else:
            canvas.line(cx - 130, cy + 50, cx + 130, cy - 30, fg_col, 3.0)
            canvas.line(cx - 130, cy + 50, cx + 130, cy + 50, fg_col, 2.0)

        canvas.text(
            f"F={f_pull:.2f} Н | s={s_pull:.2f} м | A_пол={a_u:.2f} Дж | A_затр={a_s:.2f} Дж | КПД={eta*100:.1f}%",
            20, 28, fg_col, 13
        )