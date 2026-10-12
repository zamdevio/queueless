#!/usr/bin/env python3
"""Generate the QueueLess delivery-roadmap figure for the Management Pack.

Local-only: matplotlib + Liberation fonts, no network, no external service.
Source of truth for the milestones is docs/course/submit/management-pack.md §3.

Usage:
    python3 scripts/generate-roadmap.py
    python3 scripts/generate-roadmap.py --out /tmp/roadmap.png
"""

from __future__ import annotations

import argparse
from datetime import date
from pathlib import Path

import matplotlib

matplotlib.use("Agg")

import matplotlib.dates as mdates
import matplotlib.pyplot as plt
from matplotlib.patches import Patch, Rectangle

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = REPO_ROOT / "docs" / "course" / "submit" / "assets" / "roadmap.png"

# (id, label, start, end, status)
MILESTONES: list[tuple[str, str, date, date, str]] = [
    ("M0", "Scaffold + control plane", date(2026, 10, 4), date(2026, 10, 4), "done"),
    ("M1", "Queue core", date(2026, 10, 5), date(2026, 10, 5), "done"),
    ("M2", "Live deploy", date(2026, 10, 5), date(2026, 10, 5), "done"),
    ("M3", "Production-ready v1", date(2026, 10, 5), date(2026, 10, 5), "done"),
    ("M4", "Ops hardening", date(2026, 10, 6), date(2026, 10, 6), "done"),
    ("M5", "Demo + privacy polish", date(2026, 10, 7), date(2026, 10, 7), "done"),
    ("M6", "Course pack + polish", date(2026, 10, 7), date(2026, 10, 7), "done"),
    ("M7", "Pack v1 + doc clean-up", date(2026, 10, 12), date(2026, 10, 12), "done"),
    ("M8", "Weekly reporting to closure", date(2026, 10, 13), date(2026, 10, 26), "current"),
    ("CL", "Closure + final submission", date(2026, 10, 31), date(2026, 10, 31), "planned"),
]

STATUS_COLOR = {"done": "#16a34a", "current": "#f59e0b", "planned": "#64748b"}
STATUS_WORD = {"done": "Completed", "current": "In progress", "planned": "Planned"}

INK = "#0f172a"
MUTED = "#64748b"

BANDS = [
    (date(2026, 10, 4), date(2026, 10, 12), "#eef6ff", "Build week\ncompressed (Oct 4–12)"),
    (date(2026, 10, 13), date(2026, 10, 26), "#fff8e6", "Weekly reporting\n(Oct 13–26)"),
    (date(2026, 10, 27), date(2026, 10, 31), "#f1f5f9", "Closure\n(Oct 27–31)"),
]


def build(out_path: Path) -> None:
    plt.rcParams.update(
        {
            "font.family": "Liberation Sans",
            "text.color": INK,
            "axes.edgecolor": "#cbd5e1",
            "axes.labelcolor": INK,
        }
    )

    fig = plt.figure(figsize=(12, 7.2), dpi=160)
    fig.patch.set_facecolor("white")
    grid = fig.add_gridspec(2, 1, height_ratios=[1.0, 3.4], hspace=0.18,
                            left=0.045, right=0.975, top=0.87, bottom=0.105)

    fig.suptitle("QueueLess — Delivery Roadmap", x=0.045, y=0.965,
                 ha="left", fontsize=20, fontweight="bold", color=INK)
    fig.text(0.045, 0.915,
             "BIC2263 Software Project Management  ·  milestones to the 31/10/26 project end date",
             ha="left", fontsize=10.5, color=MUTED)

    # ---------------- top: dated axis ----------------
    ax = fig.add_subplot(grid[0])
    ax.set_yticks([])
    for side in ("top", "left", "right"):
        ax.spines[side].set_visible(False)
    ax.spines["bottom"].set_color("#cbd5e1")

    lo, hi = date(2026, 10, 3), date(2026, 11, 1)
    ax.set_xlim(lo, hi)
    ax.set_ylim(-2.5, 3.4)
    ax.xaxis.set_major_locator(mdates.DayLocator(interval=2))
    ax.xaxis.set_major_formatter(mdates.DateFormatter("%d"))
    ax.tick_params(axis="x", labelsize=9, colors=MUTED, length=3)
    ax.set_xlabel("October 2026", fontsize=9.5, color=MUTED, labelpad=6)

    for start, end, tint, label in BANDS:
        ax.add_patch(
            Rectangle((mdates.date2num(start), -2.4), mdates.date2num(end) - mdates.date2num(start),
                      5.7, facecolor=tint, edgecolor="none", zorder=0)
        )
        ax.text(mdates.date2num(start) + (mdates.date2num(end) - mdates.date2num(start)) / 2,
                2.55, label, ha="center", va="center", fontsize=8.6, color=MUTED, linespacing=1.45)

    # milestone dots on a single lane; same-date milestones stagger so none overlap
    lane = 0.0
    seen: dict[date, int] = {}
    for _mid, _label, start, end, status in MILESTONES:
        color = STATUS_COLOR[status]
        if start == end:
            n = seen.get(start, 0)
            seen[start] = n + 1
            ax.plot([start], [lane + 0.55 * n], marker="o", markersize=8.5,
                    color=color, markeredgecolor="white", markeredgewidth=1.4, zorder=4)
        else:
            ax.plot([start, end], [lane, lane], color=color, linewidth=4.5,
                    solid_capstyle="round", zorder=4)

    ax.axvline(date(2026, 10, 12), color="#0ea5e9", linewidth=1.2, linestyle=(0, (4, 3)), zorder=3)
    ax.text(mdates.date2num(date(2026, 10, 12)) + 0.3, 1.75, "pack prepared", fontsize=8.4,
            color="#0284c7", rotation=0, va="center")

    # ---------------- bottom: milestone list ----------------
    axl = fig.add_subplot(grid[1])
    axl.axis("off")
    axl.set_xlim(0, 1)
    axl.set_ylim(0, len(MILESTONES) + 0.5)

    for i, (mid, label, start, end, status) in enumerate(MILESTONES):
        y = len(MILESTONES) - i
        color = STATUS_COLOR[status]
        when = f"{start:%d/%m/%y}" if start == end else f"{start:%d/%m/%y} → {end:%d/%m/%y}"
        if i % 2 == 0:
            axl.add_patch(Rectangle((0, y - 0.42), 1, 0.84, facecolor="#f8fafc",
                                    edgecolor="none", zorder=0))
        axl.plot([0.008], [y], marker="s", markersize=8, color=color, zorder=3)
        axl.text(0.032, y, mid, fontsize=10, fontweight="bold", color=INK, va="center")
        axl.text(0.085, y, label, fontsize=10.5, color=INK, va="center")
        axl.text(0.615, y, when, fontsize=10, color=MUTED, va="center", family="Liberation Mono")
        axl.text(0.975, y, STATUS_WORD[status], fontsize=10, color=color,
                 fontweight="bold", va="center", ha="right")

    legend = [
        Patch(facecolor=STATUS_COLOR["done"], label="Completed"),
        Patch(facecolor=STATUS_COLOR["current"], label="In progress"),
        Patch(facecolor=STATUS_COLOR["planned"], label="Planned"),
    ]
    axl.legend(handles=legend, loc="lower right", bbox_to_anchor=(1.0, -0.11),
               ncol=3, frameon=False, fontsize=9.5, handlelength=1.1, handleheight=0.9)

    fig.text(0.045, 0.045,
             "37 commits across 2026-10-04 → 2026-10-07  ·  github.com/zamdevio/queueless  ·  "
             "thequeueless.pages.dev  ·  figure generated 12/10/26",
             fontsize=8.6, color=MUTED, ha="left")

    out_path.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(out_path, facecolor="white")
    plt.close(fig)
    print(f"wrote {out_path} ({out_path.stat().st_size / 1024:.0f} KB)")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    build(args.out)


if __name__ == "__main__":
    main()
