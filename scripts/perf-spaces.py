#!/usr/bin/env python3
"""Build an instrumented 200-row mod; mount it only in an isolated Herdr home.

Usage: python3 scripts/perf-spaces.py <new-mod-directory> [git-ref]
Without git-ref, uses the current checkout. Never changes layouts or app state.
"""
import json
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent


def build(destination, revision=None):
    if revision:
        revision = subprocess.check_output(
            ['git', 'rev-parse', '--verify', '--end-of-options', f'{revision}^{{commit}}'], cwd=ROOT, text=True
        ).strip()
    # Exclusive creation prevents overwriting an existing mod or a live checkout.
    destination.mkdir(parents=True, exist_ok=False)
    if revision:
        files = subprocess.check_output(
            ['git', 'ls-tree', '-r', '--name-only', revision, 'mods/orca-sidebar-projects'], cwd=ROOT, text=True
        ).splitlines()
        for file in files:
            target = destination / Path(file).relative_to('mods/orca-sidebar-projects')
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(subprocess.check_output(['git', 'show', f'{revision}:{file}'], cwd=ROOT))
    else:
        shutil.copytree(ROOT / 'mods/orca-sidebar-projects', destination, dirs_exist_ok=True)
    metrics = 'perf-metrics.js'
    (destination / metrics).write_text('export const metrics = { created: 0 };\n')
    # Count explicit factories in ALL imported local helpers, not just main.js.
    # Native internals (text, tooltips, scrollbars, etc.) are still not counted.
    for file in destination.glob('*.js'):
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

    host_import = re.search(r'import \{ ([^}]+) \} from (\"herdr\");', source)
    assert host_import, 'Probe needs updating: Herdr imports'
    aliases = {name: f'{name} as host{name[0].upper() + name[1:]}' for name in ('spaces', 'machines', 'panes', 'agents')}
    names = [aliases.get(name.strip(), name.strip()) for name in host_import.group(1).split(',')]
    source = source.replace(host_import.group(0), 'import { ' + ', '.join(names) + ' } from \"herdr\";')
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
    timer_cx = 'timerCx' if 'timerCx => this.refreshMachines(timerCx)' in source else 'cx'
    replace_once('    this.refreshMachines(cx);\n    cx.timer.every(15000, CX => this.refreshMachines(CX));\n    cx.timer.every(15000, CX => { void this.checkSaved(CX); });'.replace('CX', timer_cx), '    this.perfTicks = 0;\n    cx.timer.every(200, cx => { if (++this.perfTicks <= 150) { console.log("PERF interval", metrics.created); metrics.created = 0; cx.notify(); } });')
    replace_once('    cx.timer.every(250, (CX) => this.checkNew(CX));'.replace('CX', timer_cx), '    cx.timer.every(250, cx => { if (this.syncRetained(cx)) cx.notify(); });' if 'syncRetained(cx)' in source else '')
    # Current Spaces wraps the actual list render in sidebarFrame(renderBody(cx)).
    # Keep the historical render anchor for git-ref benchmarks of older revisions.
    render_entry = re.search(r'^[ \t]+(renderBody|render)\(cx\) \{\n([ \t]*)const t = (?:theme\(\)|readSidebarTheme\(\));', source, re.M)
    assert render_entry, 'Probe needs updating: list render entry'
    method_indent = render_entry.group(0).split(render_entry.group(1))[0]
    body_indent = render_entry.group(2)
    source = source.replace(render_entry.group(0), render_entry.group(0).replace(f'const t = {render_entry.group(0).split("const t = ")[1]}', f'const countBefore = metrics.created;\n{body_indent}const start = Date.now();\n{body_indent}const t = {render_entry.group(0).split("const t = ")[1]}'))
    saved_start = source.find('const saved = stored("projects.saved.v1", []);', render_entry.start())
    if saved_start >= 0:
        old = 'const saved = stored("projects.saved.v1", []);'
        source = source[:saved_start] + source[saved_start:].replace(old, 'const saved = [];', 1)
    else:
        old = 'const savedRows = stored("projects.saved.v1", []).filter'
        saved_start = source.find(old, render_entry.start())
        assert saved_start >= 0, 'Probe needs updating: saved rows'
        source = source[:saved_start] + source[saved_start:].replace(old, 'const savedRows = [].filter', 1)
    replace_once('    return focusRoot(this, v_flex().size_full()', '    const result = focusRoot(this, v_flex().size_full()')
    label = json.dumps(revision or 'working-tree')
    close = source.find('\n\t}\n};\nvar WorkspaceRow', render_entry.start())
    close_indent = '\t\t'
    if close < 0:
        close_match = re.search(r'\n([ \t]*)\}\n([ \t]*)\}\n\s*class WorkspaceRow', source[render_entry.start():])
        assert close_match, 'Probe needs updating: render close'
        close = render_entry.start() + close_match.start()
        close_indent = close_match.group(1) + '  '
    source = source[:close] + f'\n{close_indent}console.log("PERF", {label}, Date.now()-start, "ms", metrics.created-countBefore, "explicit-factories");\n{close_indent}return result;' + source[close:]
    main.write_text(source)
    print(destination)


if __name__ == '__main__':
    if len(sys.argv) not in (2, 3):
        sys.exit(__doc__)
    build(Path(sys.argv[1]).resolve(), sys.argv[2] if len(sys.argv) == 3 else None)
