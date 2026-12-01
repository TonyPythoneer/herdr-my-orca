let mainView = null;
const setMainChangesView = (view) => {
	mainView = view;
};
const getMainChangesView = () => mainView;

export { getMainChangesView, setMainChangesView };
