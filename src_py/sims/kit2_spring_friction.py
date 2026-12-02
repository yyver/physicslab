from dataclasses import dataclass
import math
from core.canvas_bridge import CanvasBridge, Viewport, project_3d
from core.ui_state import UiState, ViewMode


@dataclass
class SpringFrictionSim:
    mode: str = "spring"  # "spring" | "friction"
    stiffness_k: float = 40.0
    load_mass_kg: float = 0.20
    gravity: float = 9.81

    ext_m: float = 0.049
    vel_mps: float = 0.0
    timer_s: float = 0.0
    osc_count: int = 0

    surface: str = "wood"  # "wood" | "plastic" | "cloth"
    mu: float = 0.25
    pull_force_n: float = 0.0
    block_x_m: float = 0.0

    def period_10_s(self) -> float:
        return 10.0 * 2.0 * math.pi * math.sqrt(max(self.load_mass_kg, 1e-6) / max(self.stiffness_k, 1e-6))

    def step(self, dt: float) -> None:
        if self.mode == "spring":
            eq = (self.load_mass_kg * self.gravity) / max(self.stiffness_k, 1e-6)
            acc = (-self.stiffness_k * (self.ext_m - eq) - 0.05 * self.vel_mps) / max(self.load_mass_kg, 1e-6)
            prev_disp = self.ext_m - eq
            self.vel_mps += acc * dt
            self.ext_m += self.vel_mps * dt
            self.timer_s += dt
            if prev_disp < 0.0 and (self.ext_m - eq) >= 0.0:
                self.osc_count += 1
        else:
            f_fr_max = self.mu * self.load_mass_kg * self.gravity
            net = max(0.0, self.pull_force_n - f_fr_max)
            acc = net / max(self.load_mass_kg, 1e-6)
            self.vel_mps = self.vel_mps + acc * dt if net > 0.0 else 0.0
            self.block_x_m += self.vel_mps * dt

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        if self.mode == "spring":
            y_end = 60.0 + self.ext_m * 900.0
            canvas.line(180, 40, 180, y_end, "#64748b", 3.0)
            canvas.rect(162, y_end, 36, 28, fill="#3b82f6", stroke=fg_col)
            canvas.text(f"dl={self.ext_m*100:.1f} см | T10={self.period_10_s():.2f} с | N={self.osc_count}", 20, 28, fg_col, 13)
        else:
            bx, by = project_3d(self.block_x_m * 250.0, 0.0, 0.0, vp)
            canvas.line(40, by + 18, vp.width - 40, by + 18, fg_col, 2.0)
            canvas.rect(bx, by - 18, 56, 36, fill="#f59e0b", stroke=fg_col)
            f_fr = min(self.pull_force_n, self.mu * self.load_mass_kg * self.gravity)
            canvas.text(f"Поверхность: {self.surface} | F_тр = {f_fr:.2f} Н", 20, 28, fg_col, 13)