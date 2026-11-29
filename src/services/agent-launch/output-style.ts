import { home } from "herdr";

export const styleDir = () => `${home()}/.claude/output-styles`;
export const styleTemplate = (name: string): string =>
  `---\nname: ${name}\ndescription: Describe this output style\n---\n\nYou are an interactive CLI tool that helps users with software engineering tasks.\n`;
