import { isFastModeAvailable } from "./agent-launch.js";

                                                  
function selectModelAndEffort(values, spec, providerId, model, effort) {
	if (!model) {
		values.model = null;
		values.effort = null;
		return;
	}
	values.model = model.id;
	const efforts = model.efforts;
	const modelDefaultEffort = efforts.includes(model.fallbackEffort) ? model.fallbackEffort : efforts[0];
	const kept = [effort, values.effort].find((level) => efforts.includes(level));
	values.effort = kept !== void 0 ? kept : modelDefaultEffort;
	if (values.fast && !isFastModeAvailable(spec, providerId, model)) values.fast = false;
}

export { selectModelAndEffort };
