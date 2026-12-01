import { GIT_READ_OPTIONS } from "./git-read-options.js";
import { exec } from "herdr";

                                                      
async function isGitWorkTree(location) {
	return (await exec("git", [
		...GIT_READ_OPTIONS,
		"rev-parse",
		"--show-toplevel"
	], location).catch(() => null))?.code === 0;
}

export { isGitWorkTree };
