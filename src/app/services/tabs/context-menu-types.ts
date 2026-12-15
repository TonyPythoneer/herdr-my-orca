export type RowArgs = {
  id?: string;
  ids?: string[];
  name?: string | null;
  folder?: string | null;
  path?: string | null;
  repo?: string;
  pane?: string;
  terminal?: string;
  replyTerminal?: string;
  direction?: string;
  action?: string;
  to?: string;
  disabled?: boolean;
  confirmed?: boolean;
  tabIds?: string[];
  tabId?: string;
  tabLabel?: string;
  scope?: string;
  kind?: string;
  detail?: string;
  space?: string;
  machine?: string;
};

export type Row = [label: string, command: string, args?: RowArgs];

export type MenuTarget = {
  id?: string;
  space?: string;
  pane?: string;
  terminal?: string;
  replyTerminal?: string;
  folder?: string;
  path?: string;
  top?: string;
  branch?: string;
  machine?: string | null;
  linked?: boolean;
  repo?: string;
  named?: boolean;
  name?: string;
  unread?: boolean;
  spaces?: string[];
  discoveredWorktrees?: number;
  discoveredWorktreesShown?: boolean;
};

export type MenuProps = {
  tab?: string;
  overlay?: string;
  multi?: boolean;
  target?: MenuTarget;
  sub?: string;
  parent?: string;
  focus?: boolean;
};
