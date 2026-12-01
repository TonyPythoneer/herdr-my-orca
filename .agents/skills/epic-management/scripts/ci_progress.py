# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///

import argparse
import html
import re
import subprocess
from dataclasses import dataclass
from pathlib import Path

from report import CHECKBOX, EPIC_DIRECTORY, GROUPS, TASK_FILENAME, parse_scenarios, parse_status, read_epic

ROOT = Path("docs/epic-management")
MARKER = "<!-- herdr-epic-progress-report -->"
STATUS_LINE = re.compile(r"^- \[([ x])\] (Doing|Done)(?:\s|$)", re.M)


@dataclass(frozen=True)
class TaskProgress:
    id: str
    title: str
    passed: int
    total: int
    status: str
    done_marked: bool
    warning: str = ""


@dataclass(frozen=True)
class EpicProgress:
    path: str
    title: str
    tasks: tuple[TaskProgress, ...]

    @property
    def passed(self) -> int:
        return sum(task.passed for task in self.tasks)

    @property
    def total(self) -> int:
        return sum(task.total for task in self.tasks)


def git(*args: str) -> str:
    return subprocess.check_output(["git", *args], text=True, stderr=subprocess.PIPE)


def sections(source: str) -> dict[str, str]:
    parts = re.split(r"^## ([^\n]+)\n", source, flags=re.M)
    names = parts[1::2]
    if len(names) != len(set(names)):
        raise ValueError("duplicate section")
    return dict(zip(names, (part.strip() for part in parts[2::2])))


def read_progress(path: Path, source: str) -> TaskProgress:
    task_id = path.name[:4]
    title = source.splitlines()[0].removeprefix(f"# T{task_id} ")
    values = sections(source)
    expected = values.get("Expected output (Points)", values.get("Expected output", ""))
    warnings: list[str] = []
    try:
        scenarios = parse_scenarios(expected, path)
        passed, total = sum(item.checked for item in scenarios), len(scenarios)
    except ValueError as exc:
        marks = [match for line in expected.splitlines() if (match := CHECKBOX.fullmatch(line))]
        if not marks:
            raise
        passed, total = sum(match[1] == "x" for match in marks), len(marks)
        warnings.append(f"{exc}; counts reflect recorded checkboxes only")
    status_text = values.get("Status", "")
    marks = {label: checked == "x" for checked, label in STATUS_LINE.findall(status_text)}
    done = marks.get("Done", False)
    try:
        status, _, _ = parse_status(status_text, path)
        label = str(status)
        if done and passed != total:
            raise ValueError("Done with unchecked Expected output")
    except ValueError as exc:
        label = "Invalid (Done marked)" if done else "Invalid status"
        warnings.append(str(exc))
    if warnings and label == "Done":
        label = "Invalid (Done marked)"
    return TaskProgress(task_id, title, passed, total, label, done, "; ".join(warnings))


def matches_source_branch(source: str, branch: str) -> bool:
    header = re.split(r"^## [^\n]+\n", source, maxsplit=1, flags=re.M)[0]
    targets = [value.strip().strip("`") for value in re.findall(r"^Source branch: (.+)$", header, re.M)]
    if branch in targets and len(targets) != 1:
        raise ValueError(f"Ambiguous Source branch metadata for {branch}")
    return targets == [branch]


def snapshot(ref: str, branch: str) -> list[EpicProgress]:
    commit = git("rev-parse", "--verify", f"{ref}^{{commit}}").strip()
    files = git("ls-tree", "-r", "-z", "--name-only", commit, "--", str(ROOT)).split("\0")
    paths = [Path(name) for name in files if name]
    epics: list[EpicProgress] = []
    for entry in sorted(paths):
        if (entry.name != "epic-entry.md" or len(entry.parts) != len(ROOT.parts) + 2
                or not EPIC_DIRECTORY.fullmatch(entry.parent.name)):
            continue
        source = git("show", f"{commit}:{entry.as_posix()}")
        if not matches_source_branch(source, branch):
            continue
        tasks = []
        for path in sorted(paths):
            if (path.parent.parent != entry.parent or path.parent.name not in GROUPS
                    or not TASK_FILENAME.fullmatch(path.name)):
                continue
            tasks.append(read_progress(path, git("show", f"{commit}:{path.as_posix()}")))
        ids = [task.id for task in tasks]
        if len(set(ids)) != len(ids):
            raise ValueError(f"{entry}: duplicate task ID")
        title = source.splitlines()[0].lstrip("# ")
        epics.append(EpicProgress(entry.parent.as_posix(), title, tuple(sorted(tasks, key=lambda task: task.id))))
    return epics


def percent(passed: int, total: int) -> float:
    return 100 * passed / total if total else 0.0


def bar(passed: int, total: int, width: int = 12) -> str:
    filled = min(width, int(passed * width / total)) if total else 0
    return "🟩" * filled + "⬜" * (width - filled)


def md(value: str) -> str:
    return html.escape(value, quote=False).replace("|", "&#124;").replace("\n", " ")


def delta(current: int, previous: int | None) -> str:
    if previous is None:
        return "—"
    return f"{current - previous:+d}" if current != previous else "—"


def markdown(epics: list[EpicProgress], prior: list[EpicProgress] | None,
             head: str, baseline: str, warning: str) -> str:
    lines = [MARKER, "## Epic progress", "", f"Head: `{head[:12]}` · Comparison: {md(baseline)}", "",
             "Checked BDD points are recorded acceptance, not a new CI or native verification.", ""]
    if warning:
        lines += [f"**Contract validation warning:** {md(warning)}", ""]
    if not epics:
        lines += ["No Epic matches the PR head branch.", ""]
    previous = {epic.path: epic for epic in prior or []}
    for epic in epics:
        old = previous.get(epic.path)
        done = sum(task.done_marked for task in epic.tasks)
        complete = sum(task.passed == task.total for task in epic.tasks)
        prior_text = (f"{old.passed}/{old.total} ({percent(old.passed, old.total):.1f}%)"
                      if old else "Unavailable")
        change = (f"{percent(epic.passed, epic.total) - percent(old.passed, old.total):+.1f} pp"
                  if old else "—")
        lines += [f"### {md(epic.title)}", "",
                  f"**{percent(epic.passed, epic.total):.1f}%** — {epic.passed}/{epic.total} points ({change})",
                  "", bar(epic.passed, epic.total, 20), "",
                  f"Previous: {prior_text} · Remaining: **{epic.total - epic.passed}**",
                  "", f"Done marked: **{done}/{len(epic.tasks)}** · All points checked: **{complete}** · "
                  f"Not marked Done: **{len(epic.tasks) - done}**", "",
                  "| Task | Status | Progress | Points | % | Δ points |",
                  "| :--- | :--- | :--- | ---: | ---: | ---: |"]
        old_tasks = {task.id: task for task in old.tasks} if old else {}
        for task in epic.tasks:
            prev = old_tasks.get(task.id)
            lines.append(f"| T{task.id} {md(task.title)} | {md(task.status)} | {bar(task.passed, task.total)} | "
                         f"{task.passed}/{task.total} | {percent(task.passed, task.total):.1f}% | "
                         f"{delta(task.passed, prev.passed if prev else None)} |")
        if old:
            removed = sorted(set(old_tasks) - {task.id for task in epic.tasks})
            if removed:
                lines += ["", "Removed task IDs: " + ", ".join("T" + item for item in removed)]
        warnings = [task for task in epic.tasks if task.warning]
        if warnings:
            lines += ["", "<details><summary>Task contract format warnings</summary>", ""]
            lines += [f"- T{task.id}: {md(task.warning)}" for task in warnings]
            lines += ["", "</details>"]
        lines.append("")
    removed_epics = sorted(set(previous) - {epic.path for epic in epics})
    if removed_epics:
        lines += ["Removed Epics: " + ", ".join(md(path) for path in removed_epics), ""]
    return "\n".join(lines)


def svg(epics: list[EpicProgress], prior: list[EpicProgress] | None, head: str, baseline: str,
        warning: str) -> str:
    width = 1120
    y = 44
    shapes: list[str] = []

    def text(x: int, position: int, value: str, size: int = 16, color: str = "#e5e7eb",
             weight: int = 400) -> None:
        shapes.append(f'<text x="{x}" y="{position}" font-size="{size}" fill="{color}" '
                      f'font-weight="{weight}">{html.escape(value)}</text>')

    def rect(x: int, position: int, w: float, h: int, color: str, radius: int = 5) -> None:
        shapes.append(f'<rect x="{x}" y="{position}" width="{max(0, w):.2f}" height="{h}" '
                      f'rx="{radius}" fill="{color}"/>')

    def progress(x: int, position: int, w: int, passed: int, total: int,
                 previous: int | None = None) -> None:
        rect(x, position, w, 8, "#3f3f46")
        current_width = w * passed / total if total else 0
        if previous is not None and previous < passed:
            prior_width = w * previous / total if total else 0
            rect(x, position, current_width, 8, "#86c99a")
            rect(x, position, prior_width, 8, "#16a34a")
        else:
            rect(x, position, current_width, 8, "#16a34a")

    text(32, y, "Epic progress", 28, weight=700)
    y += 28
    text(32, y, f"Head: {head[:12]}   |   {baseline}", 14, "#a1a1aa")
    y += 36
    if warning:
        text(32, y, "Contract validation warning — see PR report for details.", 15, "#fbbf24")
        y += 32
    if not epics:
        text(32, y, "No Epic matches the PR head branch.")
        y += 36
    previous = {epic.path: epic for epic in prior or []}
    for epic in epics:
        old = previous.get(epic.path)
        done = sum(task.done_marked for task in epic.tasks)
        full = sum(task.passed == task.total for task in epic.tasks)
        text(32, y, epic.title, 23, weight=700)
        y += 20
        rect(32, y, 1056, 176, "#27272a", 14)
        text(56, y + 28, "Expected output progress", 16, "#a1a1aa")
        text(56, y + 71, f"{percent(epic.passed, epic.total):.1f}%", 38, "#4ade80", 700)
        change = (f"{percent(epic.passed, epic.total) - percent(old.passed, old.total):+.1f} pp"
                  if old else "No comparison")
        text(810, y + 65, change, 18, "#a1a1aa")
        progress(56, y + 86, 1008, epic.passed, epic.total,
                 old.passed if old and old.total == epic.total else None)
        text(56, y + 118, f"Previous: {old.passed}/{old.total}" if old else "Previous: unavailable", 15, "#a1a1aa")
        text(810, y + 118, f"Now: {epic.passed}/{epic.total}", 15)
        text(56, y + 151, f"Done marked: {done}/{len(epic.tasks)}", 18, weight=600)
        text(345, y + 151, f"All points checked: {full}", 18)
        text(720, y + 151, f"Remaining: {epic.total - epic.passed}", 18)
        y += 212
        text(32, y, "Task progress", 20, weight=700)
        text(675, y, "Points", 14, "#a1a1aa")
        text(805, y, "Progress", 14, "#a1a1aa")
        text(986, y, "Δ points", 14, "#a1a1aa")
        y += 27
        old_tasks = {task.id: task for task in old.tasks} if old else {}
        for task in epic.tasks:
            previous_task = old_tasks.get(task.id)
            text(32, y, f"T{task.id}  {task.title[:68]}", 16)
            text(580, y, "!" if task.warning else "✓" if task.status == "Done" else "·",
                 18, "#fbbf24" if task.warning else "#4ade80" if task.status == "Done" else "#a1a1aa")
            text(675, y, f"{task.passed}/{task.total}")
            text(805, y, f"{percent(task.passed, task.total):.1f}%")
            text(986, y, delta(task.passed, previous_task.passed if previous_task else None))
            progress(32, y + 10, 1056, task.passed, task.total,
                     previous_task.passed if previous_task and previous_task.total == task.total else None)
            y += 43
        y += 35
    text(32, y, "Recorded checkboxes only; not final CI or native acceptance.", 14, "#a1a1aa")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{y + 30}" '
            f'viewBox="0 0 {width} {y + 30}" font-family="Arial, sans-serif">'
            f'<rect width="100%" height="100%" fill="#18181b"/>' + "".join(shapes) + "</svg>\n")


def main() -> None:
    parser = argparse.ArgumentParser(description="Render read-only CI Epic progress.")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--branch", required=True)
    parser.add_argument("--previous", default="")
    parser.add_argument("--base", default="")
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    head = git("rev-parse", "--verify", f"{args.head}^{{commit}}").strip()
    epics = snapshot(head, args.branch)
    prior = None
    baseline = "Unavailable"
    ref = args.previous if args.previous and set(args.previous) != {"0"} else args.base
    if ref:
        try:
            previous_sha = git("rev-parse", "--verify", f"{ref}^{{commit}}").strip()
            prior = snapshot(previous_sha, args.branch)
            baseline = ("Previous PR head" if ref == args.previous else "PR base") + f" {previous_sha[:12]}"
        except (subprocess.CalledProcessError, ValueError):
            baseline = "Unavailable (comparison commit or contract could not be read)"
    warnings = []
    for epic in epics:
        try:
            read_epic(Path(epic.path))
        except (ValueError, OSError) as exc:
            warnings.append(str(exc))
    warning = "; ".join(warnings)
    args.output.mkdir(parents=True, exist_ok=True)
    (args.output / "epic-progress.md").write_text(markdown(epics, prior if epics else None, head, baseline, warning), encoding="utf-8")
    image = args.output / "epic-progress.svg"
    if epics:
        image.write_text(svg(epics, prior, head, baseline, warning), encoding="utf-8")
    else:
        image.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
