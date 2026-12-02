# src_py/core/ui_state.py
from dataclasses import dataclass
from enum import Enum


class ThemeMode(str, Enum):
    LIGHT = "light"
    DARK = "dark"


class ViewMode(str, Enum):
    INTERACTIVE = "interactive"
    SCHEMA = "schema"


@dataclass
class UiState:
    theme: ThemeMode = ThemeMode.LIGHT
    view_mode: ViewMode = ViewMode.INTERACTIVE

    def toggle_theme(self) -> ThemeMode:
        self.theme = ThemeMode.DARK if self.theme == ThemeMode.LIGHT else ThemeMode.LIGHT
        return self.theme

    def set_view_mode(self, mode: ViewMode) -> None:
        self.view_mode = mode