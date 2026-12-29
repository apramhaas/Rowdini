/** Filled in by `vite.config.ts`: the version from `package.json` and the commit of the build. */
declare const __APP_VERSION__: string;
declare const __APP_COMMIT__: string;
export const APP_VERSION = __APP_VERSION__;
/** Empty when the build was not made from a Git checkout. */
export const APP_COMMIT = __APP_COMMIT__;
