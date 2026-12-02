#!/usr/bin/env python3
"""Build a virtualization and scoped-focus experiment from the real spaces card code.

Usage: python3 src/test/benchmark/perf-spaces-virtual.py <new-mod-directory>
The viewport follows the root size (600px before first layout). Not a production mod or keyboard acceptance.
"""
from pathlib import Path
import re
import runpy
import sys

ROOT = Path(__file__).resolve().parents[3]
APP_CONFIG = (ROOT / 'src/config/definitions/app.ts').read_text()
APP_NAME = re.search(r'APP_NAME = "([^"]+)"', APP_CONFIG).group(1)
APP_PREFIX = re.search(r'APP_PREFIX = "([^"]+)"', APP_CONFIG).group(1)


def build(destination):
    runpy.run_path(str(Path(__file__).with_name('perf-spaces.py')))['build'](destination)
    main = destination / 'main.js'
    source = main.read_text().expandtabs(4)

    def replace_once(old, new):
        nonlocal source
        matches = list(re.finditer(re.escape(old), source))
        if len(matches) != 1:
            lines = old.splitlines()
            pattern = r"\s*" + r"\s*\n\s*".join(re.escape(line.strip()) for line in lines)
            matches = list(re.finditer(pattern, source))
        assert len(matches) == 1, f'Virtual probe needs updating: {old!r}; candidates={[line.strip() for line in source.splitlines() if "const rows" in line]}'
        match = matches[0]
        new = new.replace("__APP_PREFIX__", APP_PREFIX).replace("__APP_NAME__", APP_NAME)
        source = source[:match.start()] + new + source[match.end():]

    source = 'import { v_virtual_list, VirtualListScrollHandle } from "gpui-base";\n' + source
    retained_rows = re.search(r'this\.retainedRows =\s*(?:/\* @__PURE__ \*/\s*)?new Map\(\);', source)
    assert retained_rows, 'Virtual probe needs updating: retained row initialization'
    source = source[:retained_rows.start()] + retained_rows.group(0) + '\n        this.virtualSizes = new Map();\n        this.virtualScroll = VirtualListScrollHandle.new();' + source[retained_rows.end():]
    replace_once('close() {\n        for (const timer of this.refreshTimers) timer.cancel();\n        this.refreshTimers = [];\n        this.refreshTimer?.cancel();\n        this.refreshTimer = null;\n        for (const { entity }', 'close() {\n        for (const timer of this.refreshTimers) timer.cancel();\n        this.refreshTimers = [];\n        this.refreshTimer?.cancel();\n        this.refreshTimer = null;\n        this.virtualScroll.release();\n        for (const { entity }')
    replace_once('return data ? v_flex().w_full().flex_none().children(this.owner.rowElements(data)) : div();', '''return data ? v_flex().w_full().flex_none().children(this.owner.rowElements(data))
      .on_size_change((size) => {
        if (this.owner.virtualSizes.get(this.key) === size.height) return;
        console.log("PERF row-height", this.key, size.height);
        this.owner.virtualSizes.set(this.key, size.height);
        this.owner.ownerCx.notify();
      }) : div();''')
    legacy_adoption = '''return !keyboardMode && held?.signature === signature
      ? [held.entity]
      : this.rowElements(data);'''
    if legacy_adoption in source:
        replace_once(legacy_adoption, 'return [];')
    else:
        replace_once('return !keyboardMode && held?.signature === signature ? [held.entity] : this.rowElements(data);', 'return [];')
    if 'const result = focusRoot(this, this.workspaceList(' in source:
        replace_once('const result = focusRoot(this, this.workspaceList(t, cx, rows, savedRows));', '''this.grouped(t, cx, rows);
    const result = focusRoot(this, this.workspaceList(t, cx, rows, savedRows)
      .on_size_change((size, cx) => {
        const height = Math.max(1, size.height - 8);
        if (this.virtualHeight === height) return;
        this.virtualHeight = height; cx.notify();
      }))''')
        child_rows = '.children(rows.length ? this.grouped(t, cx, rows) : [])'
        if child_rows not in source:
            child_rows = '.children(rows.length ? this.grouped(t,cx,rows):[])'
    else:
        replace_once('const result = focusRoot(this, v_flex().size_full()', '''    this.grouped(t, cx, rows);
    const result = focusRoot(this, v_flex().size_full()
      .on_size_change((size, cx) => {
        const height = Math.max(1, size.height - 8);
        if (this.virtualHeight === height) return;
        this.virtualHeight = height; cx.notify();
      })''')
        child_rows = '.children(rows.length ? this.grouped(t, cx, rows) : [])'
    replace_once(child_rows, '''.child(v_virtual_list("virtual-workspaces", rows.length,
              rows.map(r => Math.max(1, this.virtualSizes.get(r.virtualKey) ?? 64)), i => rows[i].w.id, range => {
              const visible = [];
              this.virtualVisible = [];
              for (let i = range.start; i < range.end; i++) {
                this.virtualVisible.push(rows[i].virtualKey);
                const held = this.retainedRows.get(rows[i].w.id);
                visible.push(held ? div().w_full().child(held.entity) : div().h(64));
              }
              return visible;
            }).track_scroll(this.virtualScroll).h(this.virtualHeight ?? 600))''')
    replace_once('this.virtualSizes = new Map();', """this.virtualSizes = new Map();
    this.virtualRendered = new Map();
    this.fs.hold = () => Boolean(this.virtualFocusPending);
    cx.bind_keys([
      { keystroke: "tab", action: "__APP_PREFIX__.virtual.next", context: "__APP_NAME__SpacesVirtual" },
      { keystroke: "shift-tab", action: "__APP_PREFIX__.virtual.previous", context: "__APP_NAME__SpacesVirtual" },
    ]);
    cx.timer.every(100, cx => {
      this.virtualFocusTick(cx);
    });""")
    replace_once('    this.grouped(t, cx, rows);', '    this.grouped(t, cx, rows);\n    this.virtualRows = [...this.retainedPending.values()];')
    replace_once('const data = this.owner.retainedPending.get(this.key);', 'const data = this.owner.retainedPending.get(this.key);\n        if (data) this.owner.virtualRendered.set(this.key, data.signature);')
    replace_once('      .on_size_change((size, cx) => {', """      .key_context("__APP_NAME__SpacesVirtual")
      .on_action("__APP_PREFIX__.virtual.next", (_e, cx) => { cx.stop_propagation(); this.virtualMove(1, cx); })
      .on_action("__APP_PREFIX__.virtual.previous", (_e, cx) => { cx.stop_propagation(); this.virtualMove(-1, cx); })
      .on_size_change((size, cx) => {""")
    replace_once('rowElements({ r, t, ps, mine, groupBy }) {', """  virtualIds({ r, groupBy }) {
    const key = r.w.id, ids = [];
    if (groupBy === "repo" && r.head) {
      ids.push(`sidebar-projects--space-head-${key}`);
      if (r.count > 0) ids.push(`${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${key}`);
      ids.push(`${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${key}`, `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${key}`);
    }
    if (groupBy !== "repo" || !this.foldedRepos.has(foldKey(r))) {
      ids.push(`sidebar-projects--space-${key}`);
      if (this.reviewOf(r.g)) ids.push(`pr-${key}`);
    }
    return ids;
  }

  virtualRequest(key, direction, cx) {
    const index = this.virtualRows.findIndex(data => data.r.virtualKey === key);
    if (index < 0) { this.virtualFocusPending = null; return; }
    const data = this.virtualCurrent.get(key);
    if (data) this.virtualQueue.set(key, data);
    while (this.fs.free.length < 64) this.fs.free.push(cx.focus_handle());
    this.virtualFocusPending = { key, direction };
    this.virtualScroll.scroll_to_item(index);
    this.notify(cx);
  }

  virtualFocusTick(cx) {
    const request = this.virtualFocusPending;
    if (!request) return;
    if (!this.virtualCurrent.has(request.key)) { this.virtualFocusPending = null; return; }
    const data = this.retainedPending.get(request.key);
    if (!data) return;
    if (this.virtualRendered.get(request.key) !== data.signature) {
      this.virtualScroll.scroll_to_item(this.virtualRows.findIndex(row => row.r.virtualKey === request.key));
      cx.notify();
      return;
    }
    const ids = this.virtualIds(data);
    const id = request.direction > 0 ? ids[0] : ids.at(-1);
    const handle = this.fs.handles.get(id);
    if (!handle) {
      this.virtualScroll.scroll_to_item(this.virtualRows.findIndex(row => row.r.virtualKey === request.key));
      cx.notify();
      while (this.fs.free.length < 64) this.fs.free.push(cx.focus_handle());
      this.retainedRows.get(request.key)?.entity.set_props({ owner: this, key: request.key });
      return;
    }
    handle.focus();
    this.virtualFocusPending = null;
    console.log("REAL handed", id, handle.is_focused());
  }

  virtualMove(direction, cx) {
    const focused = focusedStopId(this);
    const index = this.virtualRows.findIndex(data => this.virtualIds(data).includes(focused));
    if (index < 0) return;
    const ids = this.virtualIds(this.virtualRows[index]), at = ids.indexOf(focused);
    if (at + direction >= 0 && at + direction < ids.length) {
      direction > 0 ? globalThis.window.focus_next() : globalThis.window.focus_prev();
    } else {
      const next = this.virtualRows[index + direction];
      if (next) this.virtualRequest(next.r.virtualKey, direction, cx);
      else direction > 0 ? globalThis.window.focus_next() : globalThis.window.focus_prev();
    }
  }

  rowElements({ r, t, ps, mine, groupBy }) {""")
    replace_once('this.virtualSizes = new Map();', 'this.virtualSizes = new Map();\n        this.virtualQueue = new Map();\n        this.virtualCurrent = new Map();')
    retained_pending = re.search(r'this\.retainedPending =\s*(?:/\* @__PURE__ \*/\s*)?new Map\(\);(?=\s+this\.retainedFocus = focusedStopId\(this\);)', source)
    assert retained_pending, 'Virtual probe needs updating: retained pending rows'
    source = source[:retained_pending.start()] + 'this.virtualCurrent = new Map();' + source[retained_pending.end():]
    retained_row = re.search(
        r"\s+const keyboardMode = this\.retainedKeyboardMode \?\? Boolean\(shared\(\"t3-focus\"\)\);\s+const signature = data\.signature = this\.rowSignature\(data, this\.retainedFocus, keyboardMode\);\s+this\.retainedPending\.set\(key, data\);\s+const held = this\.retainedRows\.get\(key\);",
        source,
    )
    assert retained_row, 'Virtual probe needs updating: retained row state'
    source = source[:retained_row.start()] + "\n        this.virtualCurrent.set(key, data);\n        this.virtualQueue.set(key, data);" + source[retained_row.end():]
    replace_once('    this.virtualRows = [...this.retainedPending.values()];', '    this.virtualRows = [...this.virtualCurrent.values()];')
    replace_once('cx.timer.every(250, cx => { if (this.syncRetained(cx)) cx.notify(); });', 'cx.timer.every(250, cx => { this.prepareVirtualRows(); if (this.syncRetained(cx)) cx.notify(); });')
    refresh_retained = re.search(
        r"\s+const focused = focusedStopId\(this\);\s+const keyboardMode = this\.retainedKeyboardMode = Boolean\(shared\(\"t3-focus\"\)\);\s+for \(const data of this\.retainedPending\.values\(\)\) data\.signature = this\.rowSignature\(data, focused, keyboardMode\);\s+this\.retainedSynced = null;",
        source,
    )
    assert refresh_retained, 'Virtual probe needs updating: retained refresh'
    source = source[:refresh_retained.start()] + "\n        for (const key of this.virtualVisible ?? []) {\n            const data = this.virtualCurrent.get(key);\n            if (data) this.virtualQueue.set(key, data);\n        }" + source[refresh_retained.end():]
    replace_once('  virtualIds({ r, groupBy }) {', """  prepareVirtualRows(preferVisible = false) {
    const batch = [], priority = this.virtualFocusPending?.key;
    const add = key => {
      if (batch.length < 16 && this.virtualQueue.has(key) && !batch.some(entry => entry[0] === key)) batch.push([key, this.virtualQueue.get(key)]);
    };
    add(priority);
    const visible = this.virtualVisible ?? [], visibleLimit = preferVisible ? 16 : 8;
    const start = preferVisible ? 0 : (this.virtualVisibleCursor ?? 0);
    let visited = 0;
    while (visited < visible.length && batch.length < visibleLimit) {
      add(visible[(start + visited) % visible.length]);
      visited++;
    }
    if (!preferVisible && visible.length) this.virtualVisibleCursor = (start + visited) % visible.length;
    for (const key of this.virtualQueue.keys()) {
      if (batch.length === 16) break;
      add(key);
    }
    const focused = focusedStopId(this), keyboardMode = Boolean(shared("t3-focus"));
    for (const [key, data] of batch) {
      this.virtualQueue.delete(key);
      if (!this.virtualCurrent.has(key)) continue;
      data.signature = this.rowSignature(data, focused, keyboardMode);
      this.retainedPending.set(key, data);
    }
    for (const key of this.retainedPending.keys()) if (!this.virtualCurrent.has(key)) this.retainedPending.delete(key);
    this.retainedSynced = null;
  }

  virtualIds({ r, groupBy }) {""")
    replace_once('    const rows = this.ordered();', '    const rows = this.virtualProjected ?? [];')
    replace_once('cx.timer.every(250, cx => { this.prepareVirtualRows(); if (this.syncRetained(cx)) cx.notify(); });', 'cx.timer.every(250, cx => { this.virtualProjected = this.ordered(); this.prepareVirtualRows(); this.syncRetained(cx); cx.notify(); });')
    retained_init = re.search(
        r"\s+this\.virtualCurrent = new Map\(\);\s+this\.retainedFocus = focusedStopId\(this\);\s+this\.retainedKeyboardMode = Boolean\(shared\(\"t3-focus\"\)\);",
        source,
    )
    assert retained_init, 'Virtual probe needs updating: retained initialization'
    source = source[:retained_init.start()] + source[retained_init.end():]
    source = re.sub(r"\s+this\.grouped\(t, cx, rows\);\s+this\.virtualRows = \[\.\.\.this\.virtualCurrent\.values\(\)\];", "", source, count=1)
    replace_once('rows.map(r => Math.max(1, this.virtualSizes.get(r.virtualKey) ?? 64))', 'this.virtualItemSizes ?? []')
    replace_once('cx.timer.every(250, cx => { this.virtualProjected = this.ordered(); this.prepareVirtualRows(); this.syncRetained(cx); cx.notify(); });', 'cx.timer.every(250, cx => { this.projectVirtualRows(cx); this.prepareVirtualRows(); if (this.syncRetained(cx)) cx.notify(); });')
    replace_once('  prepareVirtualRows(preferVisible = false) {', """  projectVirtualRows(cx) {
    const t = theme(), ps = panes(), rows = this.ordered();
    const { groupBy, sortBy } = workspaceOptions();
    const rowAgents = agentsByRow(rows, agents());
    const counts = new Map((this.plan?.groups ?? []).map(group => [group.key, group.rows.length]));
    const repairing = new Set([...Object.keys(this.reconnecting), ...this.machines.filter(m => this.rebuilt(m)).map(m => m.name)]);
    const hidden = new Set([...repairing].filter(m => {
      const repair = this.reconnecting[m];
      return this.rebuilt(this.machines.find(k => k.name === m) ?? repair?.machine) || !!repair;
    }));
    const descriptors = planRenderRows(rows, groupBy, repairing, this.folded, hidden);
    this.virtualProjected = [];
    this.virtualCurrent = new Map();
    let host = null;
    for (const item of descriptors) {
      if (item.kind === "host") host = item.machine;
      let r, mine = [];
      if (item.kind === "row") {
        r = rows[item.index];
        mine = rowAgents.get(r) ?? [];
        if (groupBy === "repo" && !r.head && this.foldedRepos.has(foldKey(r))) continue;
      } else {
        const machine = this.machines.find(m => m.name === item.machine);
        r = {w:{id:`virtual-${item.kind}-${JSON.stringify([host, item.machine ?? item.label])}`, descriptor:item,
          machineState:machine, repair:this.reconnecting[item.machine], folded:this.folded.has(item.machine),
          hoveredTipId:this.hoveredTipId, hoveredMachineId:this.hoveredMachineId}};
      }
      r = { ...r, virtualKey: item.kind === "row" ? JSON.stringify(["workspace", r.w.id]) : JSON.stringify([item.kind, host, item.machine ?? item.label]) };
      const i = this.virtualProjected.length;
      this.virtualProjected.push(r);
      this.retainedRow({ ...r, count: counts.get(foldKey(r)) ?? 0, pos: this.rowIndex?.get(r.w.id) ?? i }, t, ps, mine, { groupBy, sortBy });
    }
    this.virtualRows = [...this.virtualCurrent.values()];
    this.virtualItemSizes = this.virtualProjected.map(r => Math.max(1, this.virtualSizes.get(r.virtualKey) ?? 64));
  }

  prepareVirtualRows(preferVisible = false) {""")
    color_start = source.index('    const colors = Object.fromEntries(sp.filter(')
    color_end = source.index('\n', source.index('setShared("space.colors", colors);', color_start))
    colors = source[color_start:color_end]
    source = source[:color_start] + source[color_end:]
    replace_once('    const sp = spaces();\n    const shUnread = shared("spaces.unread.v1");', '    const shUnread = shared("spaces.unread.v1");')
    unread_start = source.index('    const shUnread = shared("spaces.unread.v1");', source.index('  renderBody(cx) {'))
    unread_end = re.search(r"\s+this\.publishProjectState\(cx\);", source[unread_start:])
    assert unread_end, 'Virtual probe needs updating: project state publication'
    unread_end = unread_start + unread_end.start()
    unread = source[unread_start:unread_end]
    source = source[:unread_start] + source[unread_end:]
    replace_once('    const t = theme(), ps = panes(), rows = this.ordered();', '    const t = theme(), ps = panes(), rows = this.ordered(), sp = spaces();\n' + unread + '\n' + colors)
    avatar_loop = '    for (const g of Object.values(this.git)) if (g?.owner) ensureAvatar(g.owner, cx);'
    replace_once(avatar_loop, '')
    replace_once('    const { groupBy, sortBy } = workspaceOptions();\n    const rowAgents =', avatar_loop + '\n    const { groupBy, sortBy } = workspaceOptions();\n    const rowAgents =')
    replace_once('  rowElements({ r, t, ps, mine, groupBy }) {', '''  rowElements({ r, t, ps, mine, groupBy }) {
    const descriptor = r.w.descriptor;
    if (descriptor?.kind === "status") return [this.workspaceStatusGroupHeader(descriptor.label, descriptor.count, t)];
    if (descriptor?.kind === "host") return [this.workspaceHostGroupHeader(descriptor, t)];''')
    replace_once('    const key = r.w.id, ids = [];', '''    const key = r.w.id, ids = [];
    const descriptor = r.w.descriptor;
    if (descriptor?.kind === "status") return ids;
    if (descriptor?.kind === "host") {
      const m = descriptor.machine, repair = this.reconnecting[m];
      const machine = this.machines.find(k => k.name === m) ?? repair?.machine;
      ids.push(`sidebar-projects--machine-${m ?? "local"}`);
      if (this.rebuilt(machine) || repair) ids.push(`sidebar-projects--machine-connect-${m}`);
      if (!m || machine?.state === "connected") ids.push(`sidebar-projects--machine-add-${m ?? "local"}`);
      return ids;
    }''')
    replace_once('      const next = this.virtualRows[index + direction];', '      let nextIndex = index + direction;\n      while (this.virtualRows[nextIndex] && !this.virtualIds(this.virtualRows[nextIndex]).length) nextIndex += direction;\n      const next = this.virtualRows[nextIndex];')
    replace_once('    const key = r.w.id;\n    const fold = foldKey(r);', '''    const key = r.w.id;
    if (r.w.descriptor) {
      const descriptor = r.w.descriptor, m = descriptor.machine;
      return JSON.stringify([descriptor, t, keyboardMode, this.fs.keyboard,
        descriptor.kind === "host" ? [this.hoveredTipId, this.hoveredMachineId, this.folded.has(m), this.reconnecting[m], this.machines.find(machine => machine.name === m)] : null,
        this.virtualIds({ r, groupBy }).includes(focused) ? focused : null]);
    }
    const fold = foldKey(r);''')
    replace_once('  retainedRow(r, t, ps, mine, { groupBy, sortBy } = {}) {\n    const key = r.w.id;', '  retainedRow(r, t, ps, mine, { groupBy, sortBy } = {}) {\n    const key = r.virtualKey;')
    replace_once('i => rows[i].w.id', 'i => rows[i].virtualKey')
    replace_once('this.retainedRows.get(rows[i].w.id)', 'this.retainedRows.get(rows[i].virtualKey)')
    replace_once('    this.refreshRetained();\n    this.syncRetained(this.ownerCx);', '    this.refreshRetained();\n    this.prepareVirtualRows(true);\n    this.syncRetained(this.ownerCx);')
    sync_start = source.index('  syncRetained(cx) {')
    # Locate the next class method rather than an indented body line.
    sync_end = source.index('\n  }', sync_start) + len('\n  }')
    source = source[:sync_start] + '''  syncRetained(cx) {
    let operations = 0, retired = false;
    for (const key of this.retainedRows.keys()) if (!this.retainedPending.has(key)) { retired = true; break; }
    const adoptLimit = retired ? 8 : 16;
    const adopt = key => {
      if (operations === adoptLimit) return;
      const data = this.retainedPending.get(key);
      if (!data) return;
      const held = this.retainedRows.get(key);
      if (!held) {
        this.retainedRows.set(key, {signature:data.signature, entity:cx.new(WorkspaceRow,{owner:this,key})});
        operations++;
      } else if (held.signature !== data.signature) {
        held.entity.set_props({owner:this,key}); held.signature=data.signature;
        operations++;
      }
    };
    adopt(this.virtualFocusPending?.key);
    const visible = this.virtualVisible ?? [], start = this.virtualAdoptCursor ?? 0;
    let visited = 0;
    while (visited < visible.length && operations < adoptLimit / 2) {
      adopt(visible[(start + visited) % visible.length]); visited++;
    }
    if (visible.length) this.virtualAdoptCursor = (start + visited) % visible.length;
    for (const key of this.retainedPending.keys()) {
      if (operations === adoptLimit) break;
      adopt(key);
    }
    for (const [key, held] of this.retainedRows) {
      if (operations === 16) break;
      if (this.retainedPending.has(key)) continue;
      held.entity.release(); this.retainedRows.delete(key); operations++;
    }
    return operations > 0;
  }''' + source[sync_end:]
    replace_once('v_flex().id(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID).absolute().inset_0().overflow_y_scroll()', 'v_flex().id("space-list-host").absolute().inset_0().overflow_hidden()')
    replace_once('Scrollbar.vertical(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID).mode', 'Scrollbar.vertical("space-list").mode')
    replace_once('v_virtual_list("virtual-workspaces",', 'v_virtual_list("space-list",')
    loading_row = '.child(h_flex().flex_none().mx(12).mb(8).gap(8).items_center()'
    if loading_row not in source:
        loading_row = 'return h_flex().flex_none().mx(12).mb(8).gap(8).items_center()'
        loading_row_replacement = '''return h_flex().flex_none().mx(12).mb(8).gap(8).items_center()
      .on_size_change((size, cx) => {
        const height = size.height + 8;
        if (this.virtualLoadingHeight === height) return;
        this.virtualLoadingHeight = height; cx.notify();
      })'''
    else:
        loading_row_replacement = '''.child(h_flex().flex_none().mx(12).mb(8).gap(8).items_center()
              .on_size_change((size, cx) => {
                const height = size.height + 8;
                if (this.virtualLoadingHeight === height) return;
                this.virtualLoadingHeight = height; cx.notify();
              })'''
    replace_once(loading_row, loading_row_replacement)
    if 'projectVirtualRows(cx) {' not in source:
        replace_once('  prepareVirtualRows(preferVisible = false) {', '''  projectVirtualRows(cx) {
    const t = theme(), ps = panes(), rows = this.ordered();
    const { groupBy, sortBy } = workspaceOptions();
    const rowAgents = agentsByRow(rows, agents());
    const counts = new Map((this.plan?.groups ?? []).map(group => [group.key, group.rows.length]));
    const repairing = new Set([...Object.keys(this.reconnecting), ...this.machines.filter(m => this.rebuilt(m)).map(m => m.name)]);
    const hidden = new Set([...repairing].filter(m => {
      const repair = this.reconnecting[m];
      return this.rebuilt(this.machines.find(k => k.name === m) ?? repair?.machine) || !!repair;
    }));
    const descriptors = planRenderRows(rows, groupBy, repairing, this.folded, hidden);
    this.virtualProjected = [];
    this.virtualCurrent = new Map();
    let host = null;
    for (const item of descriptors) {
      if (item.kind === "host") host = item.machine;
      let r, mine = [];
      if (item.kind === "row") {
        r = rows[item.index];
        mine = rowAgents.get(r) ?? [];
        if (groupBy === "repo" && !r.head && this.foldedRepos.has(foldKey(r))) continue;
      } else {
        const machine = this.machines.find(m => m.name === item.machine);
        r = {w:{id:`virtual-${item.kind}-${JSON.stringify([host, item.machine ?? item.label])}`, descriptor:item,
          machineState:machine, repair:this.reconnecting[item.machine], folded:this.folded.has(item.machine),
          hoveredTipId:this.hoveredTipId, hoveredMachineId:this.hoveredMachineId}};
      }
      r = { ...r, virtualKey: item.kind === "row" ? JSON.stringify(["workspace", r.w.id]) : JSON.stringify([item.kind, host, item.machine ?? item.label]) };
      const i = this.virtualProjected.length;
      this.virtualProjected.push(r);
      this.retainedRow({ ...r, count: counts.get(foldKey(r)) ?? 0, pos: this.rowIndex?.get(r.w.id) ?? i }, t, ps, mine, { groupBy, sortBy });
    }
    this.virtualRows = [...this.virtualCurrent.values()];
    this.virtualItemSizes = this.virtualProjected.map(r => Math.max(1, this.virtualSizes.get(r.virtualKey) ?? 64));
  }

  prepareVirtualRows(preferVisible = false) {''')
    render_start = source.index('renderBody(cx) {')
    render_theme = re.search(r'const t = readSidebarTheme\(\);', source[render_start:])
    assert render_theme, 'Virtual probe needs updating: themed render'
    render_theme_end = render_start + render_theme.end()
    source = source[:render_theme_end] + '\n\t\tconst rows = this.virtualProjected ?? [], sp = spaces();' + source[render_theme_end:]
    main.write_text(source)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    build(Path(sys.argv[1]).resolve())
