import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import {
  isValidOutputStyleName,
  styleTemplate,
} from "../../../../src/services/agent-launch/output-style";

it("isValidOutputStyleName allows word characters and dashes only", () => {
  for (const ok of ["eli5", "my-style", "A_b"]) assert.equal(isValidOutputStyleName(ok), true, ok);
  for (const bad of ["", "a b", "../x", "a/b", "a.md"])
    assert.equal(isValidOutputStyleName(bad), false, bad);
});

it("styleTemplate writes frontmatter carrying the style name", () => {
  const text = styleTemplate("demo");
  assert.match(text, /^---\nname: demo\ndescription: .+\n---\n/);
});
