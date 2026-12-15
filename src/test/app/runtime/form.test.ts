import { describe, expect, it, vi } from "vite-plus/test";
import { defineForm } from "@/app/runtime/form";

const cx = { notify: vi.fn() };

describe("defineForm", () => {
  it("validates before submit", async () => {
    const onSubmit = vi.fn();
    const form = defineForm({
      state: { branch: "", title: "x" },
      validate: (state) =>
        state.branch ? [] : [{ name: "branch", message: "Branch is required" }],
      onSubmit,
    });
    await expect(form.submit(cx as never)).resolves.toBe(false);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(form.errors("branch")).toEqual(["Branch is required"]);
  });

  it("clears a field error when that field changes", async () => {
    const form = defineForm({
      state: { branch: "", title: "" },
      validate: (state) => [
        ...(state.branch ? [] : [{ name: "branch" as const, message: "Branch is required" }]),
        ...(state.title ? [] : [{ name: "title" as const, message: "Title is required" }]),
      ],
      onSubmit: () => undefined,
    });
    await form.submit(cx as never);
    form.model("branch").set("feat");
    form.model("branch").state.emit("change");
    expect(form.errors("branch")).toEqual([]);
    expect(form.errors("title")).toEqual(["Title is required"]);
  });

  it("ignores submit while submitting", async () => {
    let release: (() => void) | undefined;
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const form = defineForm({ state: { branch: "feat" }, onSubmit });
    const first = form.submit(cx as never);
    await expect(form.submit(cx as never)).resolves.toBe(false);
    release!();
    await expect(first).resolves.toBe(true);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("keeps state and reports $form when onSubmit throws", async () => {
    const form = defineForm({
      state: { branch: "feat" },
      onSubmit: () => {
        throw new Error("boom");
      },
    });
    await expect(form.submit(cx as never)).resolves.toBe(false);
    expect(form.errors("$form")).toEqual(["boom"]);
    expect(form.state()).toEqual({ branch: "feat" });
    expect(form.submitting()).toBe(false);
  });

  it("reset restores the initial state and clears errors", async () => {
    const form = defineForm({
      state: { branch: "feat" },
      validate: () => [{ name: "branch", message: "Branch is required" }],
      onSubmit: () => undefined,
    });
    await form.submit(cx as never);
    form.set("branch", "changed");
    form.reset();
    expect(form.state()).toEqual({ branch: "feat" });
    expect(form.errors("branch")).toEqual([]);
    expect(form.model("branch").value()).toBe("feat");
  });
});
