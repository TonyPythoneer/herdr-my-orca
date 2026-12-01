const errorMessage = (error) => String(error?.message ?? error);
function formatJson(text) {
	return JSON.stringify(JSON.parse(text), null, 2);
}
function validateJsonText(text) {
	try {
		JSON.parse(text);
		return { valid: true };
	} catch (error) {
		return {
			valid: false,
			error
		};
	}
}
function describeJsonError(error, text) {
	const message = errorMessage(error);
	const line = message.match(/\bline (\d+)\b/i);
	let number = line ? Number(line[1]) : 0;
	if (!number) {
		const position = message.match(/\bposition (\d+)\b/i);
		if (position) number = text.slice(0, Number(position[1])).split("\n").length;
	}
	return {
		message,
		line: number || 1
	};
}
function normalizeJson(text, defaultText) {
	try {
		return formatJson(text);
	} catch {
		return defaultText;
	}
}

export { describeJsonError, errorMessage, formatJson, normalizeJson, validateJsonText };
