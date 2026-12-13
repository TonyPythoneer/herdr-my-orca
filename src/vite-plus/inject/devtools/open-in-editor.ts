export type EditorOptions = {
  sourceFiles: readonly string[];
  root?: string;
  editor?: string;
};

export type EditorCommand = { command: string; args: string[] } | { error: string };

const SOURCE =
  /^(src\/(?:[\w-]+\/)*[\w-][\w.-]*\.(?:[cm]?tsx?|herdr))#L([1-9]\d{0,7}):C([1-9]\d{0,7})$/;

export function editorCommand(sourceId: string, options: EditorOptions): EditorCommand {
  const match = SOURCE.exec(sourceId);
  const file = match?.[1];
  if (!match || !file || !options.sourceFiles.includes(file))
    return { error: `Not an observed source location: ${sourceId}` };
  if (!options.root) return { error: "This build has no source root to open files from" };
  return {
    command: options.editor || "code",
    args: ["-g", `${options.root}/${file}:${match[2]}:${match[3]}`],
  };
}
