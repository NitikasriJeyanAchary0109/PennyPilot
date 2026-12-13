// Icons are drawn with react-native-svg and shipped as ES modules, which Jest does
// not need to render. Every icon becomes an empty View so screens can be tested.
const React = require("react");
const { View } = require("react-native");

module.exports = new Proxy(
  {},
  {
    get: (_target, name) =>
      name === "__esModule"
        ? false
        : (props) => React.createElement(View, { testID: `icon-${String(name)}`, ...props }),
  }
);
