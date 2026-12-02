from dataclasses import dataclass
from core.canvas_bridge import CanvasBridge, Viewport, project_3d
from core.ui_state import UiState, ViewMode


@dataclass
class BuoyancySim:
    preset: str = "wood"
    mass_kg: float = 0.24
    volume_m3: float = 0.0004
    fluid_density: float = 1000.0
    gravity: float = 9.81
    tank_height_m: float = 0.30
    water_level_m: float = 0.22

    y_m: float = 0.16
    vy_mps: float = 0.0
    dragging: bool = False

    def submerged_fraction(self) -> float:
        side = self.volume_m3 ** (1.0 / 3.0)
        bottom = self.y_m - side * 0.5
        if bottom >= self.water_level_m:
            return 0.0
        depth = min(self.water_level_m - bottom, side)
        return max(0.0, min(1.0, depth / max(side, 1e-6)))

    def forces(self) -> tuple[float, float, float]:
        frac = self.submerged_fraction()
        fg = self.mass_kg * self.gravity
        fa = self.fluid_density * self.gravity * self.volume_m3 * frac
        dynamometer_n = max(0.0, fg - fa)
        return fg, fa, dynamometer_n

    def step(self, dt: float) -> None:
        if self.dragging:
            self.vy_mps = 0.0
            return
        fg, fa, _ = self.forces()
        acc = (fa - fg - 2.2 * self.vy_mps) / max(self.mass_kg, 1e-6)
        self.vy_mps += acc * dt
        self.y_m = max(0.02, min(self.tank_height_m, self.y_m + self.vy_mps * dt))

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        fg, fa, dyn = self.forces()
        v_disp_ml = self.volume_m3 * self.submerged_fraction() * 1e6

        if ui.view_mode == ViewMode.SCHEMA:
            canvas.rect(90, 60, 160, 150, stroke=fg_col, lw=2)
            canvas.rect(92, 110, 156, 98, fill="#38bdf8")
            canvas.text(f"mg={fg:.2f}N | Fa={fa:.2f}N | V={v_disp_ml:.0f}ml", 20, 28, fg_col, 13)
            return

        bx, by = project_3d(0.0, self.y_m * 400.0, 0.0, vp)
        canvas.rect(vp.origin_x - 80, vp.origin_y - 120, 160, 120, fill="#38bdf8", stroke=fg_col, lw=2)
        canvas.rect(bx - 22, by - 22, 44, 44, fill="#d97706", stroke=fg_col, lw=1.5)
        canvas.line(bx, by, bx, by + fg * 18.0, "#ef4444", 2.0)
        canvas.line(bx, by, bx, by - fa * 18.0, "#22c55e", 2.0)
        canvas.text(f"F_dyn = {dyn:.2f} N | V_выт = {v_disp_ml:.1f} мл", 20, 28, fg_col, 13)