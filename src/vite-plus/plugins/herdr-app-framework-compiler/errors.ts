export class HerdrCompileError extends Error {
  constructor(file: string, line: number, column: number, text: string) {
    super(`${file}:${line}:${column} ${text}`);
    this.name = "HerdrCompileError";
  }
}
