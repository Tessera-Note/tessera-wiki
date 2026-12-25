from __future__ import annotations

from markdown_it import MarkdownIt

_renderer = MarkdownIt("commonmark", {"linkify": True}).enable("table")


def markdown_to_html(text: str) -> str:
    return _renderer.render(text or "")
