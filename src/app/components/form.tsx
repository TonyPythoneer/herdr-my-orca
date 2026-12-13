import type { NativeElement } from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import { resolveStyles } from "@/app/runtime/styles";
import { formStyles, type FormSlot } from "@/app/components/form.styles";
import type { Form } from "@/app/runtime/form";

type AnyForm = Form<Record<string, string | boolean>>;

export type OFormProps = {
  id: string;
  form: AnyForm;
  children: NativeElement | NativeElement[];
};

export type OFormFieldProps = {
  form: AnyForm;
  name: string;
  label: string;
  description?: string;
  required?: boolean;
  children: NativeElement;
  ui?: Partial<Record<FormSlot, Style>>;
};

export function OForm(props: OFormProps): NativeElement {
  const children = Array.isArray(props.children) ? props.children : [props.children];
  return <v_flex id={props.id}>{children}</v_flex>;
}

export function OFormField(props: OFormFieldProps): NativeElement {
  const ui = props.ui
    ? (Object.fromEntries(
        Object.entries(props.ui).filter(([, value]) => value !== undefined),
      ) as Partial<Record<FormSlot, Style>>)
    : undefined;
  const resolved = resolveStyles(formStyles, {}, ui);
  const message = props.form.error(props.name as never);
  return (
    <v_flex gap={resolved.root.gap as number | undefined}>
      <div
        text_size={resolved.label.fontSize as number | undefined}
        text_color={resolved.label.color as never}
      >
        {props.required ? `${props.label} *` : props.label}
      </div>
      {props.description !== undefined && (
        <div
          text_size={resolved.description.fontSize as number | undefined}
          text_color={resolved.description.color as never}
        >
          {props.description}
        </div>
      )}
      {props.children}
      {message ? (
        <div
          text_size={resolved.error.fontSize as number | undefined}
          text_color={resolved.error.color as never}
        >
          {message}
        </div>
      ) : null}
    </v_flex>
  );
}
