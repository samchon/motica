import type { IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieCliMotionTake } from "../../motionTake/AutoMovieCliMotionTake";
import { MOTION_TAKE_FORMS } from "./MOTION_TAKE_FORMS";
import { openMotionTake } from "./openMotionTake";

/**
 * Dispatch a motion-take operation for the production.
 *
 * A refusal names the first argument its mode's form does not admit, then
 * prints every form.
 */
export async function runMotionTakeCommand(props: {
  root: string;
  args: readonly string[];
}): Promise<IAutoMovieResult<string, AutoMovieCliMotionTake.IOpenError, AutoMovieCliMotionTake.IOpenFallback | null>> {
  const [mode, source, artifact, seconds, entry, side, ...rest]: readonly string[] =
    props.args;
  const form: string | undefined = MOTION_TAKE_FORMS.find(
    (line: string): boolean => line.split(" ")[2] === mode,
  );
  if (form === undefined)
    refuse(
      mode === undefined
        ? "motion-take needs one of save, open or branch."
        : `motion-take needs one of save, open or branch, not ${JSON.stringify(mode)}.`,
    );
  // The operands after `automovie motion-take <mode>`, as the form writes them.
  const operands: readonly string[] = form.split(" ").slice(3);
  const needs: string = `motion-take ${mode} needs ${list(
    operands.filter((operand: string): boolean => operand.startsWith("<")),
  )}.`;
  function unexpected(argument: string): string {
    return `Unexpected argument ${JSON.stringify(argument)}; motion-take ${mode} takes only ${list(operands)}.`;
  }
  if (!source || !artifact) refuse(needs);
  if (mode === "save") {
    if (!seconds) refuse(needs);
    if (!/^(?:0|[1-9]\d*)(?:\.\d+)?$/u.test(seconds))
      refuse(
        `motion-take save <output-seconds> ${JSON.stringify(seconds)} must be written like 0, 12 or 12.25.`,
      );
    if (entry !== undefined && !/^(?:0|[1-9]\d*)$/u.test(entry))
      refuse(
        `motion-take save [entry] ${JSON.stringify(entry)} must be written like 0 or 3.`,
      );
    if (side !== undefined && side !== "before" && side !== "after")
      refuse(
        `motion-take save [before|after] ${JSON.stringify(side)} must be before or after.`,
      );
    if (rest.length !== 0) refuse(unexpected(rest[0]));
  } else if (seconds !== undefined) refuse(unexpected(seconds));

  const opened: Awaited<ReturnType<typeof openMotionTake>> = await openMotionTake({
    root: props.root,
    source,
    artifact,
    ...(mode === "save"
      ? {
          create: {
            mode,
            outputSeconds: Number(seconds),
            ...(entry === undefined ? {} : { entry: Number(entry) }),
            ...(side === "before" || side === "after" ? { side } : {}),
          },
        }
      : mode === "branch"
        ? { create: { mode } }
        : {}),
  });
  if (!opened.success) return opened;
  const { take, replay }: AutoMovieCliMotionTake.IOpenResult = opened.value;
  if (mode !== "open") return { ...opened, value: JSON.stringify(take) };

  const secondsAtAnchor: number = take.anchor.sourceSeconds;
  const performance: AutoMovieCliMotionTake.IPerformance = replay.performanceAt(
    secondsAtAnchor,
  );
  const value: string = JSON.stringify({
    take,
    poses: Object.fromEntries(
      performance.performers.map(({ subject }) => [
        subject,
        performance.pose(subject)(secondsAtAnchor),
      ]),
    ),
  });
  return { ...opened, value };
}

function refuse(reason: string): never {
  throw new Error([reason, "Usage:", ...MOTION_TAKE_FORMS].join("\n"));
}

// Every form has at least two operands: "a and b", "a, b and c".
function list(items: readonly string[]): string {
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}
