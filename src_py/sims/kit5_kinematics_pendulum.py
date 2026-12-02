from dataclasses import dataclass
import math
from core.canvas_bridge import CanvasBridge, Viewport
from core.ui_state import UiState, ViewMode


@dataclass
class KinematicsPendulumSim:
    mode: str = "incline"  # "incline" | "pendulum"
    gravity: float = 9.81
    running: bool = False
    timer_s: float = 0.0

    # Наклонная направляющая
    angle_deg: float = 15.0
    mu: float = 0.05
    track_len_m: float = 1.0
    pos_s_m: float = 0.0
    vel_s_mps: float = 0.0

    # Нитяной маятник
    string_len_m: float = 0.50
    theta_rad: float = 0.25
    omega_rps: float = 0.0
    half_cycles: int = 0

    def incline_accel(self) -> float:
        rad = math.radians(self.angle_deg)
        return max(0.0, self.gravity * (math.sin(rad) - self.mu * math.cos(rad)))

    def step(self, dt: float) -> None:
        if not self.running:
            return
        self.timer_s += dt
        if self.mode == "incline":
            a = self.incline_accel()
            self.vel_s_mps += a * dt
            self.pos_s_m += self.vel_s_mps * dt
            if self.pos_s_m >= self.track_len_m:
                self.pos_s_m = self.track_len_m
                self.running = False
        else:
            prev_theta = self.theta_rad
            alpha = -(self.gravity / max(self.string_len_m, 1e-6)) * math.sin(self.theta_rad)
            self.omega_rps += alpha * dt
            self.theta_rad += self.omega_rps * dt
            if (prev_theta < 0.0 <= self.theta_rad) or (prev_theta > 0.0 >= self.theta_rad):
                self.half_cycles += 1

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        if self.mode == "incline":
            rad = math.radians(self.angle_deg)
            x0, y0 = 60.0, 80.0
            x1 = x0 + 300.0 * math.cos(rad)
            y1 = y0 + 300.0 * math.sin(rad)
            canvas.line(x0, y0, x1, y1, fg_col, 3.0)
            ratio = self.pos_s_m / max(self.track_len_m, 1e-6)
            bx = x0 + (x1 - x0) * ratio
            by = y0 + (y1 - y0) * ratio
            canvas.circle(bx, by - 8, 9, fill="#3b82f6", stroke=fg_col)
            canvas.text(
                f"s={self.pos_s_m:.2f} м | v={self.vel_s_mps:.2f} м/с | a={self.incline_accel():.2f} м/с² | t={self.timer_s:.2f} с",
                20, 28, fg_col, 13
            )
        else:
            px, py = vp.width * 0.5, 50.0
            l_px = self.string_len_m * 280.0
            bx = px + l_px * math.sin(self.theta_rad)
            by = py + l_px * math.cos(self.theta_rad)
            canvas.line(px, py, bx, by, fg_col, 2.0)
            canvas.circle(bx, by, 12, fill="#ef4444", stroke=fg_col)
            periods = self.half_cycles // 2
            canvas.text(f"L={self.string_len_m:.2f} м | Колебаний={periods}/10 | t={self.timer_s:.2f} с", 20, 28, fg_col, 13)