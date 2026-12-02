from dataclasses import dataclass
import math
from core.canvas_bridge import CanvasBridge, Viewport, project_3d
from core.ui_state import UiState, ViewMode


@dataclass
class CalorimeterSim:
    heater_type: str = "cylinder"  # "cylinder" | "hot_water"
    m_cold_kg: float = 0.20
    t_cold_init_c: float = 18.0
    c_cold: float = 4200.0

    m_hot_kg: float = 0.15
    t_hot_init_c: float = 92.0
    c_hot: float = 380.0
    rate: float = 0.75

    immersed: bool = False
    t_cold_c: float = 18.0
    t_hot_c: float = 92.0

    def equilibrium_temp(self) -> float:
        c1 = self.m_cold_kg * self.c_cold
        c2 = self.m_hot_kg * self.c_hot
        return (c1 * self.t_cold_init_c + c2 * self.t_hot_init_c) / max(c1 + c2, 1e-6)

    def transferred_heat_j(self) -> float:
        return self.m_cold_kg * self.c_cold * (self.t_cold_c - self.t_cold_init_c)

    def step(self, dt: float) -> None:
        if not self.immersed:
            return
        t_eq = self.equilibrium_temp()
        alpha = 1.0 - math.exp(-self.rate * dt)
        self.t_cold_c += (t_eq - self.t_cold_c) * alpha
        self.t_hot_c += (t_eq - self.t_hot_c) * alpha

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        q_j = self.transferred_heat_j()
        t_eq = self.equilibrium_temp()

        if ui.view_mode == ViewMode.SCHEMA:
            canvas.rect(90, 70, 170, 120, stroke=fg_col, lw=2.0)
            canvas.rect(94, 110, 162, 76, fill="#38bdf8")
            canvas.text(f"T_равн={t_eq:.1f}°C | Q={q_j:.0f} Дж", 20, 28, fg_col, 13)
            return

        bx, by = project_3d(0.0, 0.0, 0.0, vp)
        canvas.rect(bx - 65, by - 95, 130, 95, fill="#38bdf8", stroke=fg_col, lw=2.0)
        body_y = by - 55 if self.immersed else by - 145
        canvas.rect(bx - 16, body_y, 32, 42, fill="#ea580c", stroke=fg_col, lw=1.5)
        canvas.text(
            f"Вода: {self.t_cold_c:.1f}°C | Нагреватель: {self.t_hot_c:.1f}°C | Q={q_j:.0f} Дж",
            20, 28, fg_col, 13
        )