import { FOLLOW_STATE_KEY } from "./wt-follow.js";
import { notify, panes, run, setShared, shared, spaces } from "herdr";

function movedState() {
	return shared("wt-follow.moved") ?? {};
}

export { movedState };
