export const INSPECTION_SCHEMA = 1;
export const INSPECTION_LIMITS = {
  textChars: 400,
  recordsPerModule: 500,
  codeChars: 200_000,
  snapshots: 10,
  rolldownSessions: 3,
} as const;
export type InspectionLimits = typeof INSPECTION_LIMITS;
export type BuildStatus = "built" | "failed";
export type SourceSpan = { start: number; end: number };
export type AstNodeView = {
  id: number;
  kind: string;
  tag?: string;
  span: SourceSpan;
  children: AstNodeView[];
};
export type TransformOp = "replace" | "remove" | "insert" | "update" | "edit";
export type TransformRecord = {
  pass: string;
  order: number;
  nodeId?: number;
  op: TransformOp;
  span: SourceSpan;
  before: string;
  after: string;
};
export type InspectionDiagnostic = {
  rule: string;
  message: string;
  file: string;
  line: number;
  column: number;
  nodeId?: number;
};
export type EncodedMap = {
  version: 3;
  sources: (string | null)[];
  names: string[];
  mappings: string;
  sourcesContent?: (string | null)[];
  file?: string;
};
export type StageTiming = { stage: string; ms: number };
export type NodeSourceMap = { nodeId: number; sourceId: string };
export type ModuleInspection = {
  id: string;
  source: string;
  ast?: AstNodeView;
  nodeSources?: NodeSourceMap[];
  transforms: TransformRecord[];
  truncated: boolean;
  timings: StageTiming[];
  generated: { code: string; map: EncodedMap };
  diagnostics: InspectionDiagnostic[];
};
export type EntryInspection = { name: string; bundleFile: string; bundleMapFile: string };
export type EntrySnapshot = {
  schema: typeof INSPECTION_SCHEMA;
  buildId: string;
  profile: string;
  builtAt: number;
  status: BuildStatus;
  entry: EntryInspection;
  modules: ModuleInspection[];
  diagnostics: InspectionDiagnostic[];
};
export type InspectionSnapshot = {
  schema: typeof INSPECTION_SCHEMA;
  buildId: string;
  profile: string;
  builtAt: number;
  status: BuildStatus;
  entries: EntryInspection[];
  modules: ModuleInspection[];
  diagnostics: InspectionDiagnostic[];
};
