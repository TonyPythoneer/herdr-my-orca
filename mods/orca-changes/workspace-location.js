import { props, spaces } from "herdr";

                                                      
function location() {
	const space = (spaces() ?? []).find((s) => s.active);
	return {
		cwd: space?.folder ?? null,
		on: space?.machine ?? null,
		space: space?.id
	};
}
const key = () => JSON.stringify(location());
const hostProps = () => props();

export { hostProps, key, location };
