import * as fs from "node:fs";
import * as path from "node:path";

import type { AutoMovieCommand } from "../../command/AutoMovieCommand";
import { CLI_USAGE } from "./CLI_USAGE";
import { describeCliError } from "./describeCliError";
import { readCliArguments } from "./readCliArguments";
import { readCliPackageVersion } from "./readCliPackageVersion";

/**
 * Dispatch a CLI invocation and report its exit status.
 *
 * Each command loads its own modules when it runs, as Vite's CLI imports a
 * command's chunk inside its action, so `help`, `version` and the scaffold
 * commands never load the SDK the production hosts use.
 *
 * - `help` and `version` write to stdout; the version is read from this
 *   package's `package.json`.
 * - `create` writes a single production, or with `--workspace` a workspace
 *   root, into the directory resolved against the working directory.
 * - `add` fills missing scaffold catalog entries in the working directory's
 *   `pnpm-workspace.yaml` and writes a production into
 *   `movies/<family>/<directory>`.
 * - `capture` runs the capture command in the working directory as the
 *   production, resolving to its status: 1 when a cell was not drawn.
 * - `inspect` runs the inspect command in the working directory, serving the
 *   inspector page until the process is interrupted.
 * - `check` reads the production's check module and prints the selected
 *   checks' observations, executing them with `--run`, resolving to 1 when a
 *   stage that `--require` gates has a required check that did not pass.
 * - `render` runs the render command in the working directory as the
 *   production, resolving to 0 once the video is written.
 * - `review` runs the review command, resolving to 1 when the recorded page
 *   reported a script error.
 * - `physics`, `candidate` and `motion-take` run their command in the working
 *   directory and print its JSON result: the playback archive's manifest, the
 *   candidate record's path and outcome or the rating, and the motion take,
 *   with its anchor poses when opened.
 * - `test` runs the production's tests in the working directory, resolving to
 *   1 when a test failed.
 * - `build` bundles the page with the working directory's own Vite, resolving
 *   to 0 once the bundle is written.
 *
 * `create` and `add` name the production by the typed `--name`, else by the
 * `name` of the target's `package.json`, which a reinstall keeps, else by the
 * npm-safe name derived from the target's last segment. `create` into the
 * working directory itself, which no `package.json` names, asks the terminal
 * instead, offering `automovie-examples`, and takes that name without asking
 * when no terminal is attached.
 *
 * Writing stderr can itself throw. The executable assigns the result to
 * `process.exitCode` so queued output can drain.
 *
 * @param argv The full process vector; its first two positions, the
 *   executable and the script, are skipped.
 * @param commandDirectory The folder of the running command module,
 *   `lib/command` once built and `src/command` from source, which locates this
 *   package's `package.json` and executable.
 * @param cwd The working directory: the production a production command runs
 *   in and the folder a scaffold target resolves against.
 * @returns The process exit code, 0 after queuing the requested stdout text or
 *   1 after queuing a caught error's message, its distinct causes and
 *   aggregated errors without stacks.
 */
export async function runCliCommand(
  argv: readonly string[],
  commandDirectory: string,
  cwd: string,
): Promise<number> {
  try {
    const command: AutoMovieCommand = readCliArguments(argv.slice(2));
    if (command.command === "help") {
      process.stdout.write(CLI_USAGE);
      return 0;
    }
    if (command.command === "version") {
      process.stdout.write(`${readCliPackageVersion(commandDirectory)}\n`);
      return 0;
    }
    if (command.command === "capture") {
      const {
        runCaptureCommand,
      }: typeof import("../capture/runCaptureCommand") = await import(
        "../capture/runCaptureCommand"
      );
      return await runCaptureCommand({
        args: command.args,
        root: cwd,
        env: process.env,
      });
    }
    if (command.command === "inspect") {
      const {
        runInspectCommand,
      }: typeof import("../inspect/runInspectCommand") = await import(
        "../inspect/runInspectCommand"
      );
      return await runInspectCommand(
        { args: command.args, root: cwd },
        commandDirectory,
      );
    }
    if (command.command === "check") {
      const { check }: typeof import("../production/check/check") =
        await import("../production/check/check");
      return await check({
        args: command.args,
        root: cwd,
        env: process.env,
      });
    }
    if (command.command === "render") {
      const {
        runRenderCommand,
      }: typeof import("../render/runRenderCommand") = await import(
        "../render/runRenderCommand"
      );
      return await runRenderCommand({
        args: command.args,
        root: cwd,
        env: process.env,
      });
    }
    if (command.command === "review") {
      const {
        runReviewCommand,
      }: typeof import("../review/runReviewCommand") = await import(
        "../review/runReviewCommand"
      );
      return await runReviewCommand({
        args: command.args,
        root: cwd,
        env: process.env,
      });
    }
    if (command.command === "physics") {
      const {
        runProductionPhysics,
      }: typeof import("../physics/runProductionPhysics") = await import(
        "../physics/runProductionPhysics"
      );
      const result = await runProductionPhysics(cwd, command.args);
      if (!result.success) {
        console.error(JSON.stringify({
          errors: result.errors,
          completed: result.value === null ? null : {
            end: result.value.end,
            rate: result.value.rate,
            frames: result.value.frames.length,
          },
        }, null, 2));
        return 1;
      }
      console.log(result.value);
      return 0;
    }
    if (command.command === "candidate") {
      const {
        runCandidateCommand,
      }: typeof import("../candidate/runCandidateCommand") = await import(
        "../candidate/runCandidateCommand"
      );
      console.log(
        await runCandidateCommand({
          root: cwd,
          args: command.args,
        }),
      );
      return 0;
    }
    if (command.command === "test") {
      const {
        runProductionTests,
      }: typeof import("../testing/runProductionTests") = await import(
        "../testing/runProductionTests"
      );
      return await runProductionTests(cwd, command.args);
    }
    if (command.command === "build") {
      const [{ buildProductionPage }, { loadProductionDependency }]: [
        typeof import("../build/buildProductionPage"),
        typeof import("../production/imports/loadProductionDependency"),
      ] = await Promise.all([
        import("../build/buildProductionPage"),
        import("../production/imports/loadProductionDependency"),
      ]);
      return await buildProductionPage({
        root: cwd,
        args: command.args,
        vite: loadProductionDependency(cwd, "vite"),
      });
    }
    if (command.command === "motion-take") {
      const {
        runMotionTakeCommand,
      }: typeof import("../motionTake/runMotionTakeCommand") = await import(
        "../motionTake/runMotionTakeCommand"
      );
      const result: Awaited<ReturnType<typeof runMotionTakeCommand>> =
        await runMotionTakeCommand({
          root: cwd,
          args: command.args,
        });
      for (const warning of result.warnings ?? []) console.warn(JSON.stringify(warning));
      if (!result.success) {
        for (const error of result.errors) console.error(JSON.stringify(error));
        return 1;
      }
      console.log(result.value);
      return 0;
    }
    const [
      { writeScaffold },
      { selectScaffoldProjectName },
      { promptScaffoldProjectName },
    ]: [
      typeof import("../scaffold/writeScaffold"),
      typeof import("../scaffold/selectScaffoldProjectName"),
      typeof import("../scaffold/promptScaffoldProjectName"),
    ] = await Promise.all([
      import("../scaffold/writeScaffold"),
      import("../scaffold/selectScaffoldProjectName"),
      import("../scaffold/promptScaffoldProjectName"),
    ]);
    // A typed, installed or derived name, else the terminal's answer for the
    // working directory itself, which only create can target.
    const name: (
      directory: string,
      typed: string | undefined,
    ) => Promise<string> = async (directory, typed) =>
      selectScaffoldProjectName({
        directory,
        cwd,
        ...(typed === undefined ? {} : { name: typed }),
      }) ?? (await promptScaffoldProjectName());
    if (command.command === "add") {
      const catalog: string = path.join(cwd, "pnpm-workspace.yaml");
      if (!fs.existsSync(catalog))
        throw new Error(
          `add runs at an AutoMovie workspace root, and ${cwd} has no pnpm-workspace.yaml; create one with automovie create <directory> --workspace.`,
        );
      const directory: string = path.join(
        cwd,
        "movies",
        command.family,
        command.directory,
      );
      process.stdout.write(
        writeScaffold(
          directory,
          {
            kind: "workspace-production",
            name: await name(directory, command.name),
          },
          command.force,
          catalog,
        ),
      );
      return 0;
    }
    process.stdout.write(
      writeScaffold(
        path.resolve(cwd, command.directory),
        {
          kind: command.workspace ? "workspace" : "production",
          name: await name(command.directory, command.name),
        },
        command.force,
      ),
    );
    return 0;
  } catch (error) {
    process.stderr.write(describeCliError(error));
    return 1;
  }
}
