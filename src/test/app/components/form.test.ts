import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { div } from "@/test/stubs/gpui-kit";
import Form from "@/app/components/Form.herdr";
import FormField from "@/app/components/FormField.herdr";
import { defineForm } from "@/app/runtime/form";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { calls, child, children } from "@/test/stubs/gpui-recording";

beforeEach(() => {
  setAgentConfigRuntime({ key: "form", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

describe("Form", () => {
  it("shows the first field error under the field", async () => {
    const form = defineForm({
      state: { branch: "" },
      validate: () => [{ name: "branch", message: "Branch is required" }],
      onSubmit: () => undefined,
    });
    await form.submit({ notify: vi.fn() } as never);
    const el = FormField({ form, name: "branch", label: "Branch", children: div() });
    const walked = [el, ...children(el)];
    const texts = walked.flatMap((node) =>
      [...calls(node, "child"), ...calls(node, "children")].flatMap((args) => args),
    );
    expect(texts).toContain("Branch is required");
    expect(texts).toContain("Branch");
    expect(child(el, (node) => node.__node.n === "div")).toBeDefined();
  });

  it("Form wraps children with the given id", () => {
    const form = defineForm({ state: { branch: "feat" }, onSubmit: () => undefined });
    const el = Form({
      id: "my-form",
      form,
      children: FormField({ form, name: "branch", label: "Branch", children: div() }),
    });
    expect(calls(el, "id")[0]?.[0]).toBe("my-form");
  });
});
