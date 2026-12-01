# /// script
# requires-python = ">=3.11"
# dependencies = []
# ///

import argparse
import html
import re
import subprocess
import sys
from collections import Counter
from collections.abc import Iterable, Sequence
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path, PurePosixPath
from string import Template
from urllib.parse import urlsplit
from typing import Mapping

if sys.version_info < (3, 11):
    raise SystemExit("Epic Report requires Python 3.11 or newer.")

from enum import StrEnum


# Data models

class TaskKind(StrEnum):
    SEQUENTIAL = "Sequential"
    INDEPENDENT = "Independent"


class TaskStatus(StrEnum):
    TODO = "Todo"
    DOING = "Doing"
    DONE = "Done"


GROUPS = {
    "sequential-prerequisites": TaskKind.SEQUENTIAL,
    "independent-parallel-tasks": TaskKind.INDEPENDENT,
}


@dataclass(frozen=True, slots=True)
class Criterion:
    checked: bool
    label: str


@dataclass(frozen=True, slots=True)
class Scenario:
    checked: bool
    label: str
    steps: tuple[str, ...]


@dataclass(frozen=True, slots=True)
class Claim:
    cli: str
    model: str
    effort: str
    started_at: datetime

    def values(self) -> tuple[str, str, str, str]:
        return self.cli, self.model, self.effort, self.started_at.isoformat(timespec="seconds")


@dataclass(frozen=True, slots=True)
class Completion:
    finished_at: datetime
    integrated_sha: str


@dataclass(frozen=True, slots=True)
class GitTaskMetadata:
    worktree: str
    branch: str
    base: str
    target: str


@dataclass(frozen=True, slots=True)
class Scope:
    read: tuple[tuple[PurePosixPath, str], ...]
    write: tuple[PurePosixPath, ...]
    logic: tuple[str, ...]
    write_symbols: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class Task:
    id: str
    title: str
    kind: TaskKind
    status: TaskStatus
    metadata: GitTaskMetadata
    claims: tuple[Claim, ...]
    completion: Completion | None
    scope: Scope
    expected: tuple[Scenario, ...]
    linked_entry: bool = False

    @property
    def passed(self) -> int:
        return sum(item.checked for item in self.expected)

    @property
    def total(self) -> int:
        return len(self.expected)


@dataclass(frozen=True, slots=True)
class Epic:
    name: str
    target: str
    gate: tuple[Criterion, ...]
    tasks: tuple[Task, ...]


@dataclass(frozen=True, slots=True)
class GitSnapshot:
    branch: str
    commit: str
    dirty: str
    pr: str | None


# Markdown parsing and validation

TASK_FILENAME = re.compile(r"(?!0000)[0-9]{4}-[a-z0-9]+(?:-[a-z0-9]+)*\.md")
EPIC_DIRECTORY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}-[a-z0-9]+(?:-[a-z0-9]+)*")
CHECKBOX = re.compile(r"^- \[([ x])\] (.+)$")
STATUS_MARK = re.compile(r"^- \[([ x])\] (Doing|Done)(?: \x60<([^<>\x60]+)>\x60)?$")
CLAIM_MARK = re.compile(r"^  - \x60<([^<>\x60]+)>\x60$")
SHA = re.compile(r"[0-9a-f]{7,64}")
METADATA_FIELDS = ("Worktree", "Branch", "Base", "Target")
TASK_SECTIONS = ("Status", "Metadata", "Scope", "Expected output")


def require(condition: bool, path: Path, message: str) -> None:
    if not condition:
        raise ValueError(f"{path}: {message}")


def read_sections(path: Path) -> tuple[str, dict[str, str]]:
    parts = re.split(r"^## ([^\n]+)\n", path.read_text(encoding="utf-8"), flags=re.M)
    names = parts[1::2]
    require(len(set(names)) == len(names), path, "duplicate section")
    return parts[0].strip(), dict(zip(names, (value.strip() for value in parts[2::2])))


def parse_checklist(value: str, path: Path) -> tuple[Criterion, ...]:
    items: list[Criterion] = []
    for line in value.splitlines():
        if not line.strip():
            continue
        match = CHECKBOX.fullmatch(line)
        if match is None:
            raise ValueError(f"{path}: expected nonempty acceptance checkbox list")
        items.append(Criterion(match[1] == "x", match[2]))
    require(bool(items), path, "expected nonempty acceptance checkbox list")
    return tuple(items)


def parse_scenarios(value: str, path: Path) -> tuple[Scenario, ...]:
    scenarios: list[Scenario] = []
    blocks = re.split(r"\n(?=- \[[ x]\] )", value.strip())
    for block in blocks:
        lines = [line for line in block.splitlines() if line.strip()]
        require(bool(lines), path, "expected BDD scenarios")
        heading = CHECKBOX.fullmatch(lines[0])
        if heading is None:
            raise ValueError(f"{path}: expected BDD scenario checkbox")
        steps: list[str] = []
        phases: list[str] = []
        for line in lines[1:]:
            match = re.fullmatch(r"  - (Given|When|Then|And|But) (\S.*)", line)
            if match is None:
                raise ValueError(f"{path}: invalid BDD step")
            keyword, body = match.groups()
            if keyword in ("Given", "When", "Then"):
                phases.append(keyword)
            else:
                require(bool(phases), path, "BDD continuation requires a preceding step")
            steps.append(f"{keyword} {body}")
        require(phases == ["Given", "When", "Then"], path, "BDD requires Given, When, Then in order")
        scenarios.append(Scenario(heading[1] == "x", heading[2], tuple(steps)))
    return tuple(scenarios)


def parse_signature(value: str | None, length: int, path: Path) -> list[str]:
    parts = [part.strip() for part in value.split("|")] if value else []
    require(len(parts) == length and all(p and p != "..." for p in parts), path, "invalid signature")
    return parts


def parse_timestamp(value: str, path: Path) -> datetime:
    try:
        result = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError as exc:
        raise ValueError(f"{path}: invalid ISO8601 timestamp: {value}") from exc
    require(result.utcoffset() is not None, path, "timestamp must include timezone")
    return result


def parse_claim(line: str, path: Path) -> Claim:
    match = CLAIM_MARK.fullmatch(line)
    if match is None:
        raise ValueError(f"{path}: invalid claim history")
    cli, model, effort, started = parse_signature(match[1], 4, path)
    return Claim(cli, model, effort, parse_timestamp(started, path))


def entry_link(path: Path) -> str:
    return f" — [Check T{path.name[:4]} in Epic entry](../epic-entry.md#tasks)"


def parse_status(value: str, path: Path) -> tuple[TaskStatus, tuple[Claim, ...], Completion | None]:
    lines = value.splitlines()
    require(len(lines) >= 2, path, "expected Doing and Done checkboxes")
    doing = STATUS_MARK.fullmatch(lines[0])
    done = STATUS_MARK.fullmatch(lines[-1].removesuffix(entry_link(path)))
    if doing is None or done is None or doing[2] != "Doing" or done[2] != "Done" or doing[3]:
        raise ValueError(f"{path}: expected Doing with nested claim history, then Done")
    require(not (doing[1] == "x" and done[1] == "x"), path, "Doing and Done cannot both be checked")
    claims = tuple(parse_claim(line, path) for line in lines[1:-1])
    require(all(a.started_at > b.started_at for a, b in zip(claims, claims[1:])),
            path, "claims must be newest first")
    if done[1] == "x":
        require(bool(claims), path, "claimed task requires attribution")
        finished, sha = parse_signature(done[3], 2, path)
        completion = Completion(parse_timestamp(finished, path), sha)
        require(completion.finished_at >= claims[0].started_at and SHA.fullmatch(sha) is not None,
                path, "invalid completion time or integrated SHA")
        return TaskStatus.DONE, claims, completion
    require(not done[3], path, "only Done may contain completion signature")
    if doing[1] == "x":
        require(bool(claims), path, "claimed task requires attribution")
        return TaskStatus.DOING, claims, None
    require(not claims, path, "Todo cannot have claim history")
    return TaskStatus.TODO, (), None


def parse_metadata(value: str, status: TaskStatus, target: str, path: Path) -> GitTaskMetadata:
    fields: dict[str, str] = {}
    for line in value.splitlines():
        match = re.fullmatch(r"- (Worktree|Branch|Base|Target):\s*(.*)", line)
        if match is None or match[1] in fields:
            raise ValueError(f"{path}: invalid or duplicate metadata field")
        fields[match[1]] = match[2].strip().strip("\x60")
    require(set(fields) == set(METADATA_FIELDS), path, "metadata fields must be Worktree, Branch, Base, Target")
    metadata = GitTaskMetadata(*(fields[key] for key in METADATA_FIELDS))
    require(metadata.target == target, path, "Target must match Source branch")
    if status != TaskStatus.TODO:
        require(all(value and value not in ("...", "Unknown", "N/A")
                    for value in (metadata.worktree, metadata.branch, metadata.base)),
                path, "missing actual Git metadata")
        require(metadata.branch != target and SHA.fullmatch(metadata.base) is not None,
                path, "invalid worker branch/base")
    else:
        require(not (metadata.worktree or metadata.branch or metadata.base),
                path, "Todo must not have worker Git metadata")
    return metadata


def parse_scope(value: str, path: Path) -> Scope:
    reads: list[tuple[PurePosixPath, str]] = []
    writes: list[PurePosixPath] = []
    write_symbols: list[str] = []
    logic: list[str] = []
    grouped = value.startswith("### ")
    entries: list[tuple[str, str]] = []
    if grouped:
        parts = re.split(r"^### ([^\n]+)(?:\n|$)", value, flags=re.M)
        require(not parts[0].strip() and parts[1::2] == ["Batch Read", "Write", "Logic"],
                path, "Scope requires Batch Read, Write and Logic in order")
        for mode, body in zip(("Read", "Write", "Logic"), parts[2::2]):
            for line in body.splitlines():
                if not line.strip():
                    continue
                match = re.fullmatch(r"- (\S.*)", line)
                require(match is not None, path, "Scope subsections require list entries")
                entries.append((mode, match[1]))
    else:
        for line in value.splitlines():
            match = re.fullmatch(r"- (Read|Write|Logic): (.+)", line)
            require(match is not None, path, "Scope must list Read/Write paths or Logic constraints")
            entries.append((match[1], match[2]))
    for mode, reference in entries:
        if mode == "Logic":
            require(bool(reference.strip()), path, "empty Logic constraint")
            logic.append(reference.strip())
            continue
        filename, separator, symbol = reference.partition(" :: ")
        filename = filename.strip().strip("\x60")
        symbol = symbol.strip()
        relative = PurePosixPath(filename)
        require(bool(relative.parts) and not relative.is_absolute() and ".." not in relative.parts
                and not any(c in filename for c in "*?[]\\<>")
                and (not separator or (bool(symbol) and (grouped or mode == "Read"))),
                path, "invalid scope path/symbol")
        if grouped and separator:
            require(re.fullmatch(r"#?(?:[^\W\d]|[$])[\w$]*(?:\.#?(?:[^\W\d]|[$])[\w$]*)*", symbol) is not None
                    and re.fullmatch(r"L\d+", symbol) is None, path, "invalid stable symbol selector")
        if mode == "Read":
            reads.append((relative, symbol))
        else:
            writes.append(relative)
            write_symbols.append(symbol)
    require(bool(reads or writes or logic), path, "missing scope/output")
    return Scope(tuple(reads), tuple(writes), tuple(logic), tuple(write_symbols))

def read_task(path: Path, kind: TaskKind, target: str) -> Task:
    require(TASK_FILENAME.fullmatch(path.name) is not None, path, "invalid task filename/layout")
    header, sections = read_sections(path)
    task_id = path.name[:4]
    require(re.fullmatch(r"# T" + task_id + r" .+", header) is not None, path, "heading must match task ID")
    points_key = "Expected output (Points)" if "Expected output (Points)" in sections else "Expected output"
    require(set(sections) == (set(TASK_SECTIONS) - {"Expected output"} | {points_key}),
            path, "missing or unexpected task sections")
    linked = sections["Status"].endswith(entry_link(path))
    require(points_key != "Expected output (Points)" or linked, path, "Points contract requires linked Epic entry")
    status, claims, completion = parse_status(sections["Status"], path)
    metadata = parse_metadata(sections["Metadata"], status, target, path)
    scope = parse_scope(sections["Scope"], path)
    expected = parse_scenarios(sections[points_key], path)
    require(status != TaskStatus.DONE or all(item.checked for item in expected),
            path, "Done requires all Expected output scenarios")
    return Task(task_id, header[2:], kind, status, metadata, claims, completion, scope, expected, linked)


def overlaps(left: PurePosixPath, right: PurePosixPath) -> bool:
    return left == right or left in right.parents or right in left.parents


def validate_epic(epic: Epic, path: Path) -> None:
    tasks = epic.tasks
    require(bool(tasks), path, "no tasks")
    require(len({task.id for task in tasks}) == len(tasks), path, "duplicate task ID")
    sequential = sorted((task for task in tasks if task.kind == TaskKind.SEQUENTIAL), key=lambda task: task.id)
    independent = [task for task in tasks if task.kind == TaskKind.INDEPENDENT]
    for index, task in enumerate(sequential):
        require(task.status == TaskStatus.TODO or all(t.status == TaskStatus.DONE for t in sequential[:index]),
                path, f"{task.title}: sequential barrier violated")
    prerequisites_done = all(task.status == TaskStatus.DONE for task in sequential)
    for index, task in enumerate(independent):
        require(task.status == TaskStatus.TODO or prerequisites_done,
                path, f"{task.title}: prerequisite barrier violated")
        for other in independent[:index]:
            require(not any(overlaps(a, b) for a in task.scope.write for b in other.scope.write),
                    path, f"{task.title} overlaps {other.title}")
    active = [task for task in tasks if task.status == TaskStatus.DOING]
    require(len({task.metadata.branch for task in active}) == len(active), path, "duplicate active Branch")
    require(len({task.metadata.worktree for task in active}) == len(active), path, "duplicate active Worktree")
    require(not all(item.checked for item in epic.gate) or all(t.status == TaskStatus.DONE for t in tasks),
            path, "exit gate checked before all tasks Done")


def read_group(path: Path, kind: TaskKind, target: str) -> list[Task]:
    require(path.is_dir() and not path.is_symlink(), path, "missing task directory")
    children = sorted(path.iterdir())
    require(bool(children), path, "empty group requires .gitkeep")
    tasks: list[Task] = []
    for child in children:
        if child.name == ".gitkeep":
            require(len(children) == 1 and child.is_file() and not child.is_symlink() and child.stat().st_size == 0,
                    child, ".gitkeep must be empty and alone")
            continue
        require(child.is_file() and not child.is_symlink(), child, "invalid task filename/layout")
        tasks.append(read_task(child, kind, target))
    return tasks


def read_epic(path: Path) -> Epic:
    entry = path / "epic-entry.md"
    require(entry.is_file() and not entry.is_symlink(), entry, "missing Epic entry")
    header, sections = read_sections(entry)
    targets = re.findall(r"^Source branch: (.+)$", header, re.M)
    require(len(targets) == 1 and targets[0].strip() not in ("", "<branch>"), entry, "declare Source branch")
    target = targets[0].strip().strip("\x60")
    require(bool(sections.get("Expected outcome")), entry, "missing expected outcome")
    gate = parse_checklist(sections.get("Exit gate", ""), entry)
    for child in path.iterdir():
        require(child == entry or child.name in GROUPS, child, "invalid task type/layout")
    tasks = tuple(task for directory, kind in GROUPS.items()
                  for task in read_group(path / directory, kind, target))
    epic = Epic(header.splitlines()[0].lstrip("# "), target, gate, tasks)
    validate_epic(epic, path)
    task_list = sections.get("Tasks", "")
    if any(task.linked_entry for task in tasks) or re.search(r"^- \[[ x]\] ", task_list, re.M):
        checks: dict[str, tuple[bool, str]] = {}
        for line in task_list.splitlines():
            if not line.strip() or line.startswith("### "):
                continue
            match = re.fullmatch(r"- \[([ x])\] \[T(\d{4}) .+\]\(([^)]+)\)", line)
            require(match is not None, entry, "invalid Epic task checkbox/link")
            mark, task_id, link = match.groups()
            require(task_id not in checks, entry, "duplicate Epic task checkbox")
            checks[task_id] = (mark == "x", link)
        require(set(checks) == {task.id for task in tasks}, entry, "Epic task checklist must match all tasks")
        for task in tasks:
            group = next(name for name, kind in GROUPS.items() if kind == task.kind)
            checked, link = checks[task.id]
            require((path / link).parent == path / group
                    and (path / link).is_file()
                    and Path(link).name.startswith(task.id + "-"),
                    entry, f"T{task.id} Epic task link mismatch")
            require(checked == (task.status == TaskStatus.DONE),
                    entry, f"T{task.id} Epic entry checkbox out of sync")
    return epic


def read_epics(root: Path) -> list[Epic]:
    epics: list[Epic] = []
    if not root.exists():
        return epics
    for path in sorted(root.iterdir()):
        require(path.is_dir() and not path.is_symlink() and EPIC_DIRECTORY.fullmatch(path.name) is not None,
                path, "invalid Epic layout")
        epics.append(read_epic(path))
    return epics


# HTML rendering

TEMPLATE_PATH = Path(__file__).resolve().parent / "templates" / "report.html"
FRAGMENT = re.compile(r'<template id="([a-z_]+)">(.*?)</template>', re.S)


class ReportRenderer:
    def __init__(self, path: Path = TEMPLATE_PATH) -> None:
        self.path = path
        source = path.read_text(encoding="utf-8")
        fragments = FRAGMENT.findall(source)
        if len(fragments) != len({name for name, _ in fragments}):
            raise ValueError(f"{path}: duplicate template fragment")
        self.templates = {"page": Template(FRAGMENT.sub("", source).strip()),
                          **{name: Template(body.strip()) for name, body in fragments}}

    def fragment(self, name: str, /, **values: str | int) -> str:
        try:
            return self.templates[name].substitute(values)
        except (KeyError, ValueError) as exc:
            raise ValueError(f"{self.path}: invalid template {name}: {exc}") from exc

    def percent(self, passed: int, total: int) -> str:
        return f"{100 * passed / total if total else 0:.1f}"

    def checklist(self, items: Sequence[Criterion]) -> str:
        rendered = "".join(self.fragment("check", mark="☑" if item.checked else "☐", label=escape(item.label))
                           for item in items)
        return self.fragment("checklist", items=rendered)

    def scenarios(self, items: Sequence[Scenario]) -> str:
        rendered = "".join(
            self.fragment("scenario", mark="☑" if item.checked else "☐", label=escape(item.label),
                          steps="".join(self.fragment("step", value=escape(step)) for step in item.steps))
            for item in items
        )
        return self.fragment("scenario_list", items=rendered)

    def empty(self, message: str) -> str:
        return self.fragment("empty", message=escape(message))

    def cells(self, values: Iterable[str | int]) -> str:
        return "".join(self.fragment("cell", value=escape(value)) for value in values)

    def task(self, task: Task, epic_index: int = 0) -> str:
        meta = task.metadata
        metadata = "".join(self.fragment("metadata", key=key, value=escape(value or "—"))
                           for key, value in (("Worktree", meta.worktree), ("Branch", meta.branch),
                                              ("Base", meta.base), ("Target", meta.target)))
        rows = "".join(self.fragment("row", cells=self.cells(claim.values())) for claim in task.claims)
        history = self.fragment("history", rows=rows) if rows else self.empty("No claims.")
        completion = "—"
        if task.completion:
            completion = f"{task.completion.finished_at.isoformat(timespec='seconds')} | {task.completion.integrated_sha}"
        task_id = f"T{task.id}"
        return self.fragment("task", task_id=escape(task_id), detail_id=escape(f"e{epic_index}-{task_id}"),
                             title=escape(task.title.removeprefix(task_id + " ")), kind=escape(task.kind),
                             status=escape(task.status), state=task.status.lower(),
                             passed=task.passed, total=task.total, maximum=max(task.total, 1),
                             percent=self.percent(task.passed, task.total), history=history,
                             completion=escape(completion), metadata=metadata,
                             scope=escape(format_scope(task)), expected=self.scenarios(task.expected))

    def filters(self, key: str, label: str, options: Sequence[str], counts: Mapping[str, int],
                total: int) -> str:
        buttons = self.fragment("button", active="true", value="All", count=total)
        buttons += "".join(self.fragment("button", active="false", value=escape(option),
                                         count=counts.get(option, 0)) for option in options)
        return self.fragment("filter", key=key, label=escape(label),
                             extra_class=" sub" if key == "status" else "", buttons=buttons)

    def epic(self, epic: Epic, epic_index: int = 0) -> str:
        tasks = epic.tasks
        counts = Counter(task.status for task in tasks)
        kinds = Counter(str(task.kind) for task in tasks)
        bars = "".join(self.fragment("bar", state=status.lower(), count=counts[status])
                       for status in TaskStatus if counts[status])
        legend = " · ".join(f"{status}: {counts[status]}" for status in TaskStatus)
        legend_items = "".join(self.fragment("legend_item", state=status.lower(),
                                              status=status, count=counts[status])
                               for status in TaskStatus)
        rows: list[str] = []
        for kind in TaskKind:
            group = [task for task in tasks if task.kind == kind]
            group_counts = Counter(task.status for task in group)
            rows.append(self.fragment("type_row", kind=kind, todo=group_counts[TaskStatus.TODO],
                                      doing=group_counts[TaskStatus.DOING], done=group_counts[TaskStatus.DONE],
                                      passed=sum(task.passed for task in group),
                                      total=sum(task.total for task in group)))
        passed = sum(task.passed for task in tasks)
        total = sum(task.total for task in tasks)
        return self.fragment("epic", name=escape(epic.name), target=escape(epic.target),
                             passed=passed, scenario_total=total, maximum=max(total, 1),
                             percent=self.percent(passed, total), done=counts[TaskStatus.DONE],
                             total=len(tasks), legend=escape(legend), bars=bars, legend_items=legend_items,
                             rows="".join(rows), gate=self.checklist(epic.gate),
                             gate_passed=sum(item.checked for item in epic.gate), gate_total=len(epic.gate),
                             type_filter=self.filters("type", "Task type", tuple(TaskKind), kinds, len(tasks)),
                             status_filter=self.filters("status", "Task status", tuple(TaskStatus), {str(status): counts[status] for status in TaskStatus}, len(tasks)),
                             empty_hidden=" hidden" if tasks else "",
                             tasks="".join(self.task(task, epic_index) for task in sorted(tasks, key=lambda task: task.id)))

    def render(self, epics: Sequence[Epic], git: GitSnapshot) -> str:
        pr = self.fragment("pr", url=escape(git.pr)) if git.pr else ""
        return self.fragment("page", branch=escape(git.branch), commit=escape(git.commit), dirty=escape(git.dirty),
                             pr=pr, generated=escape(datetime.now().astimezone().isoformat(timespec="seconds")),
                             epics="".join(self.epic(epic, index) for index, epic in enumerate(epics)) or self.empty("No active Epics."))


def escape(value: str | int) -> str:
    return html.escape(str(value), quote=True)


def format_scope(task: Task) -> str:
    lines = [f"Read: {path}" + (f" :: {symbol}" if symbol else "") for path, symbol in task.scope.read]
    lines.extend(f"Write: {path}" + (f" :: {symbol}" if symbol else "")
                 for path, symbol in zip(task.scope.write, task.scope.write_symbols))
    lines.extend(f"Logic: {constraint}" for constraint in task.scope.logic)
    return "\n".join(lines)


# Git snapshot and CLI

def command(*args: str) -> str | None:
    try:
        return subprocess.run(args, capture_output=True, text=True, timeout=8, check=True).stdout.strip()
    except (OSError, subprocess.SubprocessError):
        return None


def git_snapshot() -> GitSnapshot:
    branch = command("git", "branch", "--show-current")
    commit = command("git", "rev-parse", "HEAD")
    dirty = command("git", "status", "--porcelain")
    pr = command("gh", "pr", "view", "--json", "url", "--jq", ".url") if branch else None
    if pr:
        url = urlsplit(pr)
        if url.scheme != "https" or url.netloc != "github.com" or not re.fullmatch(r"/[^/]+/[^/]+/pull/\d+", url.path):
            pr = None
    return GitSnapshot(branch or "(detached or unavailable)", commit or "Unavailable",
                       "Unknown" if dirty is None else "Dirty" if dirty else "Clean", pr)


def main() -> None:
    parser = argparse.ArgumentParser(description="Validate Epic Markdown and generate one offline HTML report.")
    parser.add_argument("--root", type=Path, default=Path("docs/epic-management"))
    parser.add_argument("--output", type=Path, default=Path("artifacts/epic-report.html"))
    args = parser.parse_args()
    root: Path = args.root
    output: Path = args.output
    try:
        require(output.suffix.lower() == ".html", output, "output must be HTML")
        require(not output.resolve().is_relative_to(root.resolve()), output, "output must be outside Epic root")
        rendered = ReportRenderer().render(read_epics(root), git_snapshot())
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(rendered, encoding="utf-8")
    except (ValueError, OSError) as exc:
        parser.exit(1, f"Epic report rejected: {exc}\nPrevious output, if any, was not refreshed.\n")
    print(output)


if __name__ == "__main__":
    main()
