import { expect, test } from "vite-plus/test";
import { HEAP_CEILING_MB, headroomMB } from "@/devtools/services/heap-sampler";

const MEBIBYTE = 1_048_576;

test.for([
  { limitMB: 0, expected: 0 },
  { limitMB: 1, expected: 1 },
  { limitMB: 100, expected: 100 },
  { limitMB: 255, expected: 255 },
  { limitMB: HEAP_CEILING_MB * 2, expected: HEAP_CEILING_MB - 1 },
])("finds the largest allocatable size below $limitMB MB", ({ limitMB, expected }) => {
  expect(headroomMB((bytes) => bytes <= limitMB * MEBIBYTE)).toBe(expected);
});
