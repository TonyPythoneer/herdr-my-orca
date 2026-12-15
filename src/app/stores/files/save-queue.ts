export type SaveDocument = {
  full: string;
  disk?: string;
  queue?: Promise<void>;
  failure?: unknown;
};

export type SaveWrite = (path: string, text: string, expected: string | undefined) => unknown;

export function queueSave(doc: SaveDocument, text: string, write: SaveWrite): Promise<void> {
  const task = (doc.queue ?? Promise.resolve()).then(async () => {
    if (doc.failure) throw doc.failure;
    if (text === doc.disk) return;
    try {
      await write(doc.full, text, doc.disk);
      doc.disk = text;
    } catch (e) {
      doc.failure = e;
      throw e;
    }
  });
  doc.queue = task.catch(() => undefined);
  return task;
}
