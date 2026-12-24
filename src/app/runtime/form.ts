import type { Context } from "gpui-kit";
import { defineModel, type Model } from "@/app/runtime/model";

export type FormError<S> = { name: (keyof S & string) | "$form"; message: string };

export type Form<S extends Record<string, string | boolean>> = {
  state(): Readonly<S>;
  model<K extends keyof S & string>(name: K, options?: ModelFieldOptions): Model;
  set<K extends keyof S & string>(name: K, value: S[K]): void;
  errors(name?: (keyof S & string) | "$form"): string[];
  error(name: (keyof S & string) | "$form"): string;
  setError(name: (keyof S & string) | "$form", message: string): void;
  submitting(): boolean;
  setSubmitting(value: boolean): void;
  submit(cx: Context): Promise<boolean>;
  reset(): void;
  release(): void;
};

export type ModelFieldOptions = {
  placeholder?: string;
  onUpdateValue?: (value: string, cx: Context) => void;
  onFocus?: (cx: Context) => void;
  onBlur?: (cx: Context) => void;
};

export type FormOptions<S extends Record<string, string | boolean>> = {
  state: S;
  initialState?: S;
  validate?: (state: Readonly<S>) => FormError<S>[];
  onSubmit: (state: Readonly<S>, cx: Context) => void | Promise<void>;
  notify?: (cx: Context) => void;
  validateOnChange?: boolean;
};

type FieldName<S extends Record<string, string | boolean>> = (keyof S & string) | "$form";

type ErrorMap<S extends Record<string, string | boolean>> = Map<FieldName<S>, string[]>;

function isStringField(value: unknown): value is string {
  return typeof value === "string";
}

function errorMessageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function toErrorMap<S extends Record<string, string | boolean>>(
  found: readonly FormError<S>[],
): ErrorMap<S> {
  const map: ErrorMap<S> = new Map();
  for (const entry of found) {
    const list = map.get(entry.name) ?? [];
    list.push(entry.message);
    map.set(entry.name, list);
  }
  return map;
}

class FormImpl<S extends Record<string, string | boolean>> implements Form<S> {
  private readonly initial: S;
  private readonly values: Record<string, string | boolean>;
  private readonly models = new Map<string, Model>();
  private readonly options: FormOptions<S>;
  private errorMap: ErrorMap<S> = new Map();
  private submittingFlag = false;

  constructor(options: FormOptions<S>) {
    this.options = options;
    this.initial = { ...(options.initialState ?? options.state) } as S;
    this.values = { ...this.initial } as Record<string, string | boolean>;
  }

  state(): Readonly<S> {
    return { ...this.values } as S;
  }

  model<K extends keyof S & string>(name: K, options?: ModelFieldOptions): Model {
    const existing = this.models.get(name);
    if (existing) return existing;
    const created = this.createModel(name, options);
    this.models.set(name, created);
    return created;
  }

  set<K extends keyof S & string>(name: K, value: S[K]): void {
    this.values[name] = value;
    const bound = this.models.get(name);
    if (bound && isStringField(value)) bound.set(value);
    this.clearFieldError(name);
  }

  errors(name?: FieldName<S>): string[] {
    if (name !== undefined) return [...(this.errorMap.get(name) ?? [])];
    return [...this.errorMap.values()].flat();
  }

  error(name: FieldName<S>): string {
    return this.errorMap.get(name)?.[0] ?? "";
  }

  setError(name: FieldName<S>, message: string): void {
    if (message) this.errorMap.set(name, [message]);
    else this.errorMap.delete(name);
  }

  submitting(): boolean {
    return this.submittingFlag;
  }

  setSubmitting(value: boolean): void {
    this.submittingFlag = value;
  }

  submit(cx: Context): Promise<boolean> {
    if (this.submittingFlag) return Promise.resolve(false);
    if (!this.runValidate()) {
      this.notify(cx);
      return Promise.resolve(false);
    }
    this.submittingFlag = true;
    return this.runSubmit(cx);
  }

  reset(): void {
    for (const key of Object.keys(this.initial)) {
      this.values[key] = this.initial[key as keyof S];
      const bound = this.models.get(key);
      if (bound && isStringField(this.initial[key as keyof S]))
        bound.set(String(this.initial[key as keyof S]));
    }
    this.errorMap = new Map();
  }

  release(): void {
    for (const model of this.models.values()) model.release();
  }

  private notify(cx: Context): void {
    this.options.notify?.(cx);
  }

  private runValidate(): boolean {
    if (!this.options.validate) return true;
    const found = this.options.validate(this.state());
    this.errorMap = toErrorMap(found);
    return found.length === 0;
  }

  private clearFieldError(name: string): void {
    if (!this.errorMap.has(name as FieldName<S>)) return;
    const next = new Map(this.errorMap);
    next.delete(name as FieldName<S>);
    this.errorMap = next;
  }

  private createModel(name: string, fieldOptions?: ModelFieldOptions): Model {
    return defineModel({
      value: isStringField(this.values[name]) ? String(this.values[name]) : "",
      placeholder: fieldOptions?.placeholder,
      onUpdateValue: (value, cx) => {
        this.values[name] = value;
        if (this.options.validateOnChange) this.runValidate();
        else this.clearFieldError(name);
        fieldOptions?.onUpdateValue?.(value, cx);
        this.notify(cx);
      },
      onSubmit: (_value, cx) => {
        void this.submit(cx);
      },
      onFocus: fieldOptions?.onFocus,
      onBlur: fieldOptions?.onBlur,
    });
  }

  private async runSubmit(cx: Context): Promise<boolean> {
    try {
      await this.options.onSubmit(this.state(), cx);
      this.submittingFlag = false;
      return true;
    } catch (error) {
      this.submittingFlag = false;
      this.errorMap.set("$form", [errorMessageOf(error)]);
      this.notify(cx);
      return false;
    }
  }
}

export function defineForm<S extends Record<string, string | boolean>>(
  options: FormOptions<S>,
): Form<S> {
  return new FormImpl(options);
}
