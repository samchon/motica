#!/usr/bin/env node
import { enableCompileCache } from "node:module";

// V8 caches the compiled code of every module this process loads, so a later
// run skips compiling the SDK's modules again (TypeScript's `tsc` entry does
// the same). Enable it before the command loads them.
enableCompileCache();

// The executable entry runs unconditionally: a `require.main === module` guard
// is false under ttsx, whose bootstrap is the main module and loads this file
// by `require`, so `pnpm start` would exit without running.
void import("./command/AutoMovieCliCommand")
  .then(
    ({
      AutoMovieCliCommand,
    }: typeof import("./command/AutoMovieCliCommand")): Promise<number> =>
      AutoMovieCliCommand.run(process.argv),
  )
  .then((code: number): void => {
    process.exitCode = code;
  });
