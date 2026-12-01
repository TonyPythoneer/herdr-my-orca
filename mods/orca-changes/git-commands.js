import { GIT_OPTIONS } from "./git-options.js";
import { exec } from "herdr";

                                              
const runGit = (args, location) => exec("git", [...GIT_OPTIONS, ...args], location);
const gitIn = (target) => (args) => runGit(args, {
	cwd: target.root,
	on: target.on
});
const ghIn = (target) => (args) => exec("gh", args, {
	cwd: target.root,
	on: target.on
});

export { ghIn, gitIn, runGit };
