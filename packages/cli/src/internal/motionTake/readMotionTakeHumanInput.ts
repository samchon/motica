import type { IAutoMovieConstraintError, IAutoMovieResult } from "@automovie/interface";

/**
 * Read the Human input a take source registers for a shot, refusing a shot it
 * does not register itself, such as a name inherited from `Object.prototype`.
 *
 * @param human The source's Human inputs by shot.
 * @param shot The anchored shot.
 * @returns The shot's authored input or the missing registration finding.
 */
export function readMotionTakeHumanInput<Input>(
  human: Readonly<Record<string, Input>>,
  shot: string,
): IAutoMovieResult<Input, IAutoMovieConstraintError, null> {
  const input: Input | undefined = Object.hasOwn(human, shot) ? human[shot] : undefined;
  if (input === undefined)
    return {
      success: false,
      value: null,
      errors: [{
        domain: "constraint", kind: "type", severity: "error", path: `$input.source.human[${JSON.stringify(shot)}]`,
        value: shot, expected: "An authored motion input owned by the anchored shot.",
        reason: `take-provider: no Human source registered for shot ${shot}`,
        fix: "Register a motion input for the selected shot or choose a supported shot.",
      }],
    };
  return { success: true, value: input };
}
