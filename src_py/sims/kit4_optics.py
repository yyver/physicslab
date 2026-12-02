from dataclasses import dataclass
import math
from core.canvas_bridge import CanvasBridge, Viewport
from core.ui_state import UiState, ViewMode


@dataclass
class OpticsSim:
    focal_length_m: float = 0.15
    object_dist_m: float = 0.35
    distant_source: bool = False
    screen_dist_m: float = 0.26

    def image_metrics(self) -> tuple[float, float, str]:
        f = self.focal_length_m
        if self.distant_source:
            return f, 0.0, "d -> inf"
        d = self.object_dist_m
        if abs(d - f) < 1e-5:
            return math.inf, math.inf, "d = F"
        d_img = (d * f) / (d - f)
        gamma = -d_img / d
        if d > 2.0 * f:
            regime = "d > 2F"
        elif d > f:
            regime = "F < d < 2F"
        else:
            regime = "d < F (мнимое)"
        return d_img, gamma, regime

    def step(self, dt: float) -> None:
        pass

    def render(self, canvas: CanvasBridge, vp: Viewport, ui: UiState) -> None:
        bg = "#12161f" if ui.theme == "dark" else "#f6f8fb"
        fg_col = "#e6edf3" if ui.theme == "dark" else "#111827"
        canvas.clear(vp.width, vp.height, bg)

        d_img, gamma, regime = self.image_metrics()
        axis_y = vp.height * 0.55
        lens_x = vp.width * 0.50
        scale = 420.0

        canvas.line(20, axis_y, vp.width - 20, axis_y, fg_col, 1.5, dashed=True)
        canvas.line(lens_x, axis_y - 70, lens_x, axis_y + 70, "#38bdf8", 3.0)

        obj_x = lens_x - self.object_dist_m * scale
        canvas.line(obj_x, axis_y, obj_x, axis_y - 40, "#22c55e", 2.5)

        if math.isfinite(d_img):
            img_x = lens_x + d_img * scale
            img_h = 40.0 * gamma
            canvas.line(obj_x, axis_y - 40, lens_x, axis_y - 40, "#f59e0b", 1.5)
            canvas.line(lens_x, axis_y - 40, img_x, axis_y - img_h, "#f59e0b", 1.5)
            canvas.line(obj_x, axis_y - 40, img_x, axis_y - img_h, "#f59e0b", 1.5)
            canvas.line(img_x, axis_y, img_x, axis_y - img_h, "#ef4444", 2.5)

        d_str = "inf" if not math.isfinite(d_img) else f"{d_img*100:.1f} см"
        canvas.text(f"Режим: {regime} | f = {d_str} | Г = {gamma:.2f}", 20, 28, fg_col, 13)