import { exec, home, readTextFile, writeTextFile } from "herdr";

                                            
const styleDir = () => `${home()}/.claude/output-styles`;
const isValidOutputStyleName = (name) => /^[\w-]+$/.test(name);
const styleTemplate = (name) => `---\nname: ${name}\ndescription: Describe this output style\n---\n\nYou are an interactive CLI tool that helps users with software engineering tasks.\n`;
async function listCustomOutputStyles() {
	const { stdout } = await exec("ls", [styleDir()]).catch(() => ({ stdout: "" }));
	return stdout.split("\n").filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
}
async function ensureOutputStyleFile(name) {
	const file = `${styleDir()}/${name}.md`;
	if (await readTextFile(file).catch(() => null) === null) {
		await exec("mkdir", ["-p", styleDir()]);
		await writeTextFile(file, styleTemplate(name), null);
	}
}

export { ensureOutputStyleFile, isValidOutputStyleName, listCustomOutputStyles, styleDir, styleTemplate };
