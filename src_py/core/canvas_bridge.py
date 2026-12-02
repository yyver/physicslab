# src_py/core/canvas_bridge.py
from dataclasses import dataclass


@dataclass
class Viewport:
    width: float
    height: float
    origin_x: float
    origin_y: float
    scale: float = 1.0


class CanvasBridge:
    def clear(self, width: float, height: float, bg: str) -> None:
        raise NotImplementedError

    def rect(self, x: float, y: float, w: float, h: float, fill: str = "", stroke: str = "", lw: float = 1.0) -> None:
        raise NotImplementedError

    def line(self, x1: float, y1: float, x2: float, y2: float, color: str, lw: float = 1.5, dashed: bool = False) -> None:
        raise NotImplementedError

    def circle(self, x: float, y: float, r: float, fill: str = "", stroke: str = "", lw: float = 1.0) -> None:
        raise NotImplementedError

    def text(self, content: str, x: float, y: float, color: str, size: int = 12) -> None:
        raise NotImplementedError


def project_3d(x: float, y: float, z: float, vp: Viewport) -> tuple[float, float]:
    # 3D-перспектива/изометрия на 2D-холсте для комплектов *-3d
    sx = vp.origin_x + (x - z * 0.55) * vp.scale
    sy = vp.origin_y - (y + z * 0.35) * vp.scale
    return sx, sy