#!/usr/bin/env python3
"""Build an instrumented 200-row mod; mount it only in an isolated Herdr home.

Usage: python3 src/test/benchmark/perf-spaces.py <new-mod-directory> [git-ref]
Without git-ref, uses the current checkout. Never changes layouts or app state.
"""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
APP_PREFIX = re.search(r'APP_PREFIX = "([^"]+)"', (ROOT / "src/config/definitions/app.ts").read_text()).group(1)


def build(destination, revision=None):
    if revision:
        revision = subprocess.check_output(
            ['git', 'rev-parse', '--verify', '--end-of-options', f'{revision}^{{commit}}'], cwd=ROOT, text=True
        ).strip()
    # Exclusive creation prevents overwriting an existing mod or a live checkout.
    destination.mkdir(parents=True, exist_ok=False)
    if revision:
        files = subprocess.check_output(
            ['git', 'ls-tree', '-r', '--name-only', revision, f'mods/{APP_PREFIX}-sidebar-projects'], cwd=ROOT, text=True
        ).splitlines()
        if not files:
            raise SystemExit(f'{revision} has no tracked mods/{APP_PREFIX}-sidebar-projects tree')
        for file in files:
            target = destination / Path(file).relative_to(f'mods/{APP_PREFIX}-sidebar-projects')
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(subprocess.check_output(['git', 'show', f'{revision}:{file}'], cwd=ROOT))
    else:
        shutil.copytree(ROOT / f'dist/mods/{APP_PREFIX}-sidebar-projects', destination, dirs_exist_ok=True)
    metrics = 'perf-metrics.js'
    (destination / metrics).write_text('export const metrics = { created: 0 };\n')
    # Count explicit factories in ALL imported local helpers, not just main.js.
    # Native internals (text, tooltips, scrollbars, etc.) are still not counted.
    for file in destination.rglob('*.js'):
        if file.name == metrics or file.name.endswith('.test.js'):
            continue
        source = file.read_text()
        wrappers = []

        def instrument(match):
            names = [part.strip() for part in match[1].split(',')]
            for index, name in enumerate(names):
                if name in {'div', 'svg', 'image', 'v_flex', 'h_flex'}:
                    names[index] = f'{name} as native_{name}'
                    wrappers.append(f'const {name} = (...args) => {{ metrics.created++; return native_{name}(...args); }};')
            return 'import { ' + ', '.join(names) + ' } from ' + match[2] + ';'

        source = re.sub(r'import \{ ([^}]+) \} from ("gpui-(?:kit|base)");', instrument, source)
        if wrappers:
            source = f'import {{ metrics }} from "./{metrics}";\n' + source + '\n' + '\n'.join(wrappers) + '\n'
        file.write_text(source)
    main = destination / 'main.js'
    source = main.read_text()

    def replace_once(old, new):
        nonlocal source
        assert source.count(old) == 1, f'Probe needs updating: {old!r}'
        source = source.replace(old, new)

    host_import = re.search(r'import \{ ([^}]+) \} from ("herdr");', source)
    assert host_import, 'Probe needs updating: Herdr imports'
    aliases = {name: f'{name} as host{name[0].upper() + name[1:]}' for name in ('spaces', 'machines', 'panes', 'agents')}
    names = [aliases.get(name.strip(), name.strip()) for name in host_import.group(1).split(',')]
    source = source.replace(host_import.group(0), 'import { ' + ', '.join(names) + ' } from "herdr";')
    fixture = '''
const fixtureSpaces = Array.from({length:200},(_,i)=>({id:`fixture-${i}`,name:`Workspace ${i}`,folder:`/tmp/fixture-${i}`,tabs:[{id:`tab-${i}`}],active:i===0,status:"idle"}));
const fixtureAgents = fixtureSpaces.map((s,i)=>({tab:s.tabs[0].id,address:`agent-${i}`,status:"idle",title:`Agent ${i}`}));
const spaces = () => fixtureSpaces;
const agents = () => fixtureAgents;
const panes = () => [];
const machines = () => [];
'''
    class_anchor = 'export default class Spaces extends View {' if 'export default class Spaces extends View {' in source else 'var Spaces = class extends View {'
    replace_once(class_anchor, fixture + '\n' + class_anchor)
    replace_once('this.loaded = Object.keys(this.git).length > 0;', 'this.loaded = true;')
    git_init = re.search(r'this\.git = (?:\{ \.{3}stored\("git.cache.v2", \{\}\) \}|stored\("git.cache.v2", \{\}\));', source)
    assert git_init, 'Probe needs updating: git initialization'
    replace_once(git_init[0], 'this.git = {};')
    refresh = source.index("this.refreshMachines(cx);", source.index("startWorkspaceRefresh(cx"))
    checks = source.index("this.checkSaved(", refresh)
    close_timer = source.index("\n\t\tthis.refreshTimer =", checks)
    source = source[:refresh] + 'this.perfTicks = 0;\n\t\tcx.timer.every(200, cx => { if (++this.perfTicks <= 150) { console.log("PERF interval", metrics.created); metrics.created = 0; cx.notify(); } });' + source[close_timer:]
    check_new = re.search(r'(?m)^\s*this\.refreshTimer\s*=\s*cx\.timer\.every\(.*?this\.checkNew\(.*?\);', source)
    assert check_new, 'Probe needs updating: refresh interval'
    replacement = 'this.refreshTimer = cx.timer.every(250, cx => { if (this.syncRetained(cx)) cx.notify(); });' if 'syncRetained(cx)' in source else ''
    source = source[:check_new.start()] + check_new.group(0)[:len(check_new.group(0)) - len(check_new.group(0).lstrip())] + replacement + source[check_new.end():]
    render_entry = re.search(r'^[ \t]+(renderBody|render)\(cx\) \{\n([ \t]*)const t = (?:theme\(\)|readSidebarTheme\(\));', source, re.M)
    assert render_entry, 'Probe needs updating: list render entry'
    body_indent = render_entry.group(2)
    theme_call = render_entry.group(0).split('const t = ')[1]
    source = source.replace(render_entry.group(0), render_entry.group(0).replace(f'const t = {theme_call}', f'const countBefore = metrics.created;\n{body_indent}const start = Date.now();\n{body_indent}const t = {theme_call}'))
    if 'const saved = stored("projects.saved.v1", []);' in source:
        replace_once('const saved = stored("projects.saved.v1", []);', 'const saved = [];')
    else:
        replace_once('return stored("projects.saved.v1", []).filter(', 'return [].filter(')
    focus_root = 'return focusRoot(this, v_flex().size_full()'
    if focus_root not in source:
        focus_root = 'return focusRoot(this, this.workspaceList('
    replace_once(focus_root, focus_root.replace('return ', 'const result = '))
    label = json.dumps(revision or 'working-tree')
    result_start = source.index('const result = ', render_entry.start())
    close = source.find('\n\t}\n', result_start)
    close_indent = '\t\t'
    if close < 0:
        close = source.find('\n  }\n', result_start)
        close_indent = '    '
    assert close >= 0, 'Probe needs updating: render close'
    source = source[:close] + f'\n{close_indent}console.log("PERF", {label}, Date.now()-start, "ms", metrics.created-countBefore, "explicit-factories");\n{close_indent}return result;' + source[close:]
    main.write_text(source)
    print(destination)


if __name__ == '__main__':
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    build(Path(sys.argv[1]).resolve(), sys.argv[2] if len(sys.argv) == 3 else None)
