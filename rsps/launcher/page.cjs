/** How the game's page is built on a player's PC: as the game does it, without checking the code again. That was done before the update was sent. What's ready is kept, so that only what changed is made next time. */
const { join } = require("node:path");
const game = join(process.cwd(), "craco.config.js"), config = require(game), before = config.webpack.configure;
const Terser = require(require.resolve("terser-webpack-plugin", { paths: [process.cwd()] }));

module.exports = { ...config, webpack: { ...config.webpack, configure: (webpack, context) => {
  const now = before(webpack, context);
  now.plugins = now.plugins.filter((plugin) => !/^(ForkTsChecker|ESLint)/.test(plugin.constructor.name));
  now.optimization.minimizer = now.optimization.minimizer.map((one) => one.constructor.name === "TerserPlugin" ? new Terser({ minify: Terser.esbuildMinify }) : one);
  now.cache.name = "dominion";
  now.cache.buildDependencies = { ...now.cache.buildDependencies, ours: [__filename, game] };
  // The build stops before it has written down what's ready, so it's asked to do that first.
  now.plugins.push({ apply: (compiler) => void process.once("beforeExit", () => compiler.close(() => {})) });
  return now;
} } };
