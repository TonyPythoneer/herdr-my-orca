import { bridgeEvery, jsonWriter, reportError } from "@/devtools/services/devtools-bridge";

export const HEAP_SAMPLE_MS = 60_000;
export const HEAP_SAMPLE_HISTORY = 480;
export const HEAP_CEILING_MB = 1024;
const MEBIBYTE = 1_048_576;

export type HeapSample = Readonly<{
  at: number;
  headroomMB: number;
  counts: Readonly<Record<string, number>>;
}>;

export function headroomMB(
  canAllocate: (bytes: number) => boolean,
  ceilingMB = HEAP_CEILING_MB,
): number {
  let low = 0;
  let high = ceilingMB;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (canAllocate(middle * MEBIBYTE)) low = middle;
    else high = middle;
  }
  return low;
}

function tryAllocate(bytes: number): boolean {
  try {
    return new ArrayBuffer(bytes).byteLength === bytes;
  } catch {
    return false;
  }
}

export function startHeapSampler(
  path: string,
  counts: () => Record<string, number>,
): { cancel(): void } {
  const write = jsonWriter(path);
  let samples: readonly HeapSample[] = [];
  const sample = (): void => {
    const next = { at: Date.now(), headroomMB: headroomMB(tryAllocate), counts: counts() };
    samples = [...samples, next].slice(-HEAP_SAMPLE_HISTORY);
    write(() => samples).catch(reportError("Orca heap sampler"));
  };
  return bridgeEvery(HEAP_SAMPLE_MS, sample);
}
