import { GIT_OPTIONS } from "./git-options.js";
import { exec } from "herdr";

                                              
const gitIn = (target) => (args) => exec("git", [...GIT_OPTIONS, ...args], {
	cwd: target.root,
	on: target.on
});
const ghIn = (target) => (args) => exec("gh", args, {
	cwd: target.root,
	on: target.on
});

export { ghIn, gitIn };
