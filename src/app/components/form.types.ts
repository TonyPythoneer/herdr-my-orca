import type { NativeElement } from "gpui-kit";
import type { Style } from "@/app/runtime/style-properties";
import type { FormSlot } from "@/app/components/form.styles";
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
