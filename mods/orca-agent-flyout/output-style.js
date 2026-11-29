import { home } from "herdr";

                                            
const styleDir = () => `${home()}/.claude/output-styles`;
const styleTemplate = (name) => `---\nname: ${name}\ndescription: Describe this output style\n---\n\nYou are an interactive CLI tool that helps users with software engineering tasks.\n`;

export { styleDir, styleTemplate };
