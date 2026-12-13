// Screen tests wait on mocked promises, debounces and re-renders. The library's
// default 1 s wait is too tight on a loaded machine (CI runners, or this
// project's 8 GB laptop while Docker and Ollama are running) and caused
// intermittent failures. A passing wait returns as soon as its condition holds,
// so a longer limit costs nothing when tests pass.
const { configure } = require("@testing-library/react-native");

configure({ asyncUtilTimeout: 5000 });
