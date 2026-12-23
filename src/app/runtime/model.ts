import type { Context } from "gpui-kit";
import {
  InputState as InputStateFactory,
  TextareaState as TextareaStateFactory,
  type InputState,
  type TextareaState,
} from "gpui-base";

export type ModelOptions = {
  value?: string;
  placeholder?: string;
  rows?: number;
  onUpdateValue?: (value: string, cx: Context) => void;
  onSubmit?: (value: string, cx: Context) => void;
  onFocus?: (cx: Context) => void;
  onBlur?: (cx: Context) => void;
};

export type Model = {
  readonly state: InputState;
  value(): string;
  set(value: string): void;
  focused(): boolean;
  focus(): void;
  release(): boolean;
};

export type TextareaModel = {
  readonly state: TextareaState;
  value(): string;
  set(value: string): void;
  focused(): boolean;
  focus(): void;
  release(): boolean;
};

type TextState = {
  value(): string;
  set_value(next: string): void;
  focus(): void;
  blur(): void;
  release(): boolean;
  on(
    event: "change" | "submit" | "focus" | "blur",
    handler: (event: unknown, cx: Context) => void,
  ): boolean;
};

function buildModel<S extends TextState>(
  state: S,
  options: ModelOptions,
): Model & { readonly state: S } {
  let focused = false;
  let releasedValue: string | undefined;
  state.on("change", (_event, cx) => {
    if (options.onUpdateValue) options.onUpdateValue(state.value(), cx);
    cx.notify();
  });
  if (options.onSubmit) {
    state.on("submit", (_event, cx) => options.onSubmit!(state.value(), cx));
  }
  if (options.onFocus) {
    state.on("focus", (_event, cx) => {
      focused = true;
      options.onFocus!(cx);
    });
  }
  if (options.onBlur) {
    state.on("blur", (_event, cx) => {
      focused = false;
      options.onBlur!(cx);
    });
  }
  return {
    state,
    value: () => releasedValue ?? state.value(),
    set: (value: string) => {
      if (releasedValue === undefined) state.set_value(value);
      else releasedValue = value;
    },
    focused: () => focused,
    focus: () => {
      if (releasedValue === undefined) state.focus();
    },
    release: () => {
      if (releasedValue !== undefined) return false;
      releasedValue = state.value();
      focused = false;
      return state.release();
    },
  } as Model & { readonly state: S };
}

export function defineModel(options: ModelOptions = {}): Model {
  const state = InputStateFactory.new({
    value: options.value,
    placeholder: options.placeholder,
  }) as InputState;
  return buildModel(state as TextState, options) as Model;
}

export function defineTextareaModel(options: ModelOptions = {}): TextareaModel {
  const state = TextareaStateFactory.new({
    value: options.value,
    placeholder: options.placeholder,
    rows: options.rows,
  }) as TextareaState;
  return buildModel(state as unknown as TextState, options) as unknown as TextareaModel;
}
