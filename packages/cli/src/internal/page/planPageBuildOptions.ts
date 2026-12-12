import type { AutoMovieCliProductionPageTypes } from "../../production/AutoMovieCliProductionPageTypes";

/**
 * The bundling options `automovie build` applies over the production's own
 * Vite configuration when it bundles the production's page. Vite merges an
 * inline configuration over the config file member by member (vite 7.3.8
 * `resolveConfig`, `mergeConfig(loadResult.config, config)`), so these replace
 * only `target` and `commonjsOptions.strictRequires` and keep every other
 * choice the production makes.
 *
 * `@automovie/human` is the one CommonJS SDK package a production installs,
 * and its modules require one another in a cycle. Rollup's CommonJS plugin
 * hoists a required module's body unless it wraps the module, and only forced
 * wrapping (`strictRequires: true`) keeps the lazy initialization the cycle
 * needs. ES2022 is the language level the SDK packages compile to, so the
 * bundle keeps their syntax instead of lowering it to Vite's default browser
 * target.
 */
export function planPageBuildOptions(): AutoMovieCliProductionPageTypes.BuildOptions {
  return {
    target: "es2022",
    commonjsOptions: { strictRequires: true },
  };
}
