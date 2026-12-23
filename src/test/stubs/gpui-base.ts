type Builder = { name: string; args: unknown[] } & Record<string, (...args: unknown[]) => Builder>;
type Call = [string, unknown[]];
type InputHandler = (event: unknown, cx: { notify(): void }) => void;
type InputEventName = "change" | "submit" | "focus" | "blur" | "paste_other";
const callsByElement = new WeakMap<object, Call[]>();

export const callsOf = (value: object): Call[] => callsByElement.get(value) ?? [];
import { agentConfigRuntime } from "@/test/support/agent-config-runtime";
import { recordedElement } from "@/test/stubs/gpui-recording";
import { element } from "@/test/stubs/gpui-kit";

function builder(name: string, ...args: unknown[]): Builder {
  if (agentConfigRuntime()) return recordedElement(name, ...args) as unknown as Builder;
  const record = { name, args };
  const calls: Call[] = [];
  const proxy: Builder = new Proxy(record as Builder, {
    get(target, key: string) {
      if (key in target) return target[key];
      return (...values: unknown[]) => {
        if (key === "when" && values[0]) (values[1] as (value: Builder) => unknown)(proxy);
        else if (key !== "when") calls.push([key, values]);
        return proxy;
      };
    },
  });
  callsByElement.set(proxy, calls);
  return proxy;
}

class TextInputState {
  __v: string;
  readonly fns: Partial<Record<InputEventName, InputHandler>> = {};
  private handlers = new Map<InputEventName, InputHandler[]>();
  private released = false;

  constructor(value = "") {
    this.__v = value;
  }

  static new(
    options: { placeholder?: string; value?: string; rows?: number } = {},
  ): TextInputState {
    return new TextInputState(options.value);
  }

  private assertLive(): void {
    if (this.released) throw new Error("this input state has been released");
  }

  value(): string {
    this.assertLive();
    return this.__v;
  }

  set_value(next: string): void {
    this.assertLive();
    this.__v = next;
    this.emit("change");
  }

  set_soft_wrap(): void {}
  set_auto_grow(): void {}
  set_masked(): void {
    this.assertLive();
  }
  set_selected_range(): void {}
  blur(): void {}
  focus(): void {
    this.assertLive();
    this.emit("focus");
  }
  release(): boolean {
    this.assertLive();
    this.released = true;
    return true;
  }
  on(event: InputEventName, handler: InputHandler): boolean {
    this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
    this.fns[event] = handler;
    return true;
  }

  emit(event: InputEventName): void {
    for (const handler of this.handlers.get(event) ?? []) handler({}, { notify() {} });
  }
}

class ScrollHandleStub {
  static new(): ScrollHandleStub {
    return new ScrollHandleStub();
  }

  scroll_to_item(): void {}
  scroll_to(): void {}
  scroll_by(): void {}
  base_handle(): ScrollHandleStub {
    return this;
  }
}

class EditorStateStub {
  private current: string;

  constructor(value = "") {
    this.current = value;
  }

  static new(options: { value?: string } = {}): EditorStateStub {
    return new EditorStateStub(options.value);
  }

  value(): string {
    return this.current;
  }

  set_value(next: string): void {
    this.current = next;
  }

  release(): boolean {
    return true;
  }

  on(): boolean {
    return true;
  }

  focus(): void {}
  blur(): void {}
}

export type ColorTokens = Record<string, `#${string}`>;
export type TextareaState = TextInputState;
export type InputState = TextInputState;
export const v_flex = (): Builder => builder("v_flex");
export const h_flex = (): Builder => builder("h_flex");
export const TextareaState = TextInputState;
export const InputState = TextInputState;
export const Textarea = { new: (state: TextInputState): Builder => builder("Textarea", state) };
export const Input = { new: (state: TextInputState): Builder => builder("Input", state) };
export const Scrollbar = { vertical: (id: string): Builder => builder("Scrollbar.vertical", id) };
export const ScrollHandle = ScrollHandleStub;
export const VirtualListScrollHandle = ScrollHandleStub;
export const EditorState = EditorStateStub;
export const Editor = { new: (state: unknown): Builder => builder("Editor", state) };
export const v_virtual_list = (...args: unknown[]): Builder => {
  const runtime = agentConfigRuntime();
  if (runtime) {
    const [id, count, sizes, key, render] = args as [
      string | number,
      number,
      number | number[],
      (index: number) => string,
      (range: { start: number; end: number }) => unknown[],
    ];
    runtime.virtual = { id, count, sizes, key, render };
  }
  return builder("v_virtual_list", ...args);
};
export const Checkbox = { new: (id: string): Builder => builder("Checkbox", id) };
export const Popover = { new: (id: string): Builder => builder("Popover", id) };
export const Switch = { new: (id: string): Builder => builder("Switch", id) };
export const Tab = { new: (id: string): Builder => builder("Tab", id) };
export const Tabs = { new: (id: string): Builder => builder("Tabs", id) };
export const Button = { new: (id: string): Builder => element("Button").id(id) as Builder };
export const Link = { new: (id: string): Builder => builder("Link", id) };
export const HoverCard = { new: (id: string): Builder => builder("HoverCard", id) };
export const Popup = {
  new: (id: string, trigger: unknown): Builder => builder("Popup", id, trigger),
};
export const TextView = {
  html: (id: string, html: string): Builder => builder("TextView.html", id, html),
  markdown: (id: string, markdown: string): Builder => builder("TextView.markdown", id, markdown),
};
