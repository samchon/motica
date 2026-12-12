import type {
  AutoMovieHumanSide,
  IAutoMovieMotionEvent,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedRoot,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanFootPitch } from "../foot-support/humanFootPitch";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareReadPreparedRotation } from "../prepared-track-sampling/prepareReadPreparedRotation";
import { prepareHumanLegTrack } from "../prepared-tracks/prepareHumanLegTrack";
import type { IHumanLegKey } from "../prepared-tracks/IHumanLegKey";
import type { IHumanShuffle } from "./IHumanShuffle";
import type { IHumanShuffleFeet } from "./IHumanShuffleFeet";
import type { IHumanShuffleFootWindows } from "./IHumanShuffleFootWindows";
import type { IHumanShuffleSpan } from "./IHumanShuffleSpan";
import { keyHumanShuffleFoot } from "./keyHumanShuffleFoot";
import { placeRangedShuffleLeg } from "./placeRangedShuffleLeg";
import { planHumanShuffle } from "./planHumanShuffle";
import { plantHumanShuffleFoot } from "./plantHumanShuffleFoot";
import { prepareHumanShuffleRoot } from "./prepareHumanShuffleRoot";
import { prepareRangedShuffleFoot } from "./prepareRangedShuffleFoot";
import { prepareRangedShuffleToes } from "./prepareRangedShuffleToes";
import { prepareStepHumanShuffle } from "./prepareStepHumanShuffle";
import { prepareWindowHumanShuffle } from "./prepareWindowHumanShuffle";

/**
 * Prepare rigid fighting-stance steps as root and foot tracks.
 *
 * Key each moving foot on its swing, let the root follow the feet, and hold
 * each foot's final place to the end of the action. A pivot foot turns on its
 * ball with the heel up, its toes extended onto the floor.
 */
export function prepareHumanShuffle<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IShuffle<Instant>,
  clearance: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const planned: IAutoMovieResult<IHumanShuffle, IAutoMovieMotionError, null> = planHumanShuffle(context, props, clearance);
  if (!planned.success) return planned;
  const requested: IHumanShuffle = planned.value;
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [...(planned.warnings ?? [])];
  const feet: IHumanShuffleFeet[] = [
    { left: requested.entry.left, right: requested.entry.right },
  ];
  const land: (feet: IHumanShuffleFeet, index: number) => IHumanShuffleFeet =
    prepareStepHumanShuffle(context.body, requested);
  for (let step: number = 0; step < requested.count; ++step)
    feet.push(land(feet[step]!, step));
  const requestedWindows: readonly IHumanShuffleFootWindows[] = (["left", "right"] as const)
    .filter((side: AutoMovieHumanSide): boolean => side !== requested.free)
    .map((side: AutoMovieHumanSide): IHumanShuffleFootWindows => {
      const window: ReturnType<typeof prepareWindowHumanShuffle> =
        prepareWindowHumanShuffle(requested, side);
      return {
        side,
        windows:
          window === undefined
            ? []
            : Array.from(
                { length: requested.count },
                (_unused: unknown, index: number): IHumanShuffleSpan =>
                  window(index),
              ),
      };
    });
  const paths: Partial<Record<AutoMovieHumanSide, IHumanLegKey[]>> = {};
  const pathErrors: IAutoMovieMotionError[] = [];
  let completed: number = requested.count;
  for (const { side, windows } of requestedWindows) {
    if (windows.length === 0) continue;
    const keyed: ReturnType<typeof keyHumanShuffleFoot> =
      keyHumanShuffleFoot(context.body, requested, feet, side, windows);
    warnings.push(...(keyed.warnings ?? []));
    if (!keyed.success) {
      pathErrors.push(...keyed.errors);
      const landing: number = keyed.value?.at(-1)?.time ?? -Infinity;
      completed = Math.min(completed, windows.filter(
        (window: IHumanShuffleSpan): boolean => window.end <= landing,
      ).length);
    }
    if (keyed.value !== null) paths[side] = keyed.value;
  }
  if (completed === 0) return failure(errors);
  // Both feet and the pelvis share the last step whose swings landed.
  const shuffle: IHumanShuffle = completed === requested.count ? requested : {
    ...requested, count: completed, end: requested.lift + completed * requested.span,
  };
  const feetWindows: readonly IHumanShuffleFootWindows[] = shuffle === requested
    ? requestedWindows
    : requestedWindows.map(({ side, windows }: IHumanShuffleFootWindows): IHumanShuffleFootWindows =>
        ({ side, windows: windows.slice(0, completed) }));
  const legs: IAutoMovieMotionHumanPreparedLimb[] = [];
  for (const { side, windows } of feetWindows) {
    if (windows.length === 0 && !context.entry.feet[side].planted) continue;
    const path: IHumanLegKey[] | undefined = paths[side];
    const keys: IHumanLegKey[] | undefined = shuffle === requested ? path
      : path?.filter((key: IHumanLegKey): boolean => key.time <= windows.at(-1)!.end);
    const track: IAutoMovieResult<ReturnType<typeof prepareHumanLegTrack>, IAutoMovieMotionError, null> = readHumanValidation(context, () =>
      prepareHumanLegTrack(context, {
        side,
        keys: keys ?? [{
          type: "stop",
          time: shuffle.lift,
          ankle: shuffle.entry[side].ankle,
          rotation: shuffle.entry[side].rotation,
        }],
        start: shuffle.lift,
        end: shuffle.end,
      }));
    if (track.success) legs.push(track.value);
    else errors.push(...track.errors);
  }
  if (errors.length !== 0) return failure(errors);
  const initial: ReturnType<typeof prepareHumanShuffleRoot> = prepareHumanShuffleRoot(
    context,
    shuffle,
    legs,
    feetWindows,
  );
  if (!initial.success) return failure(initial.errors);
  const ranged: IAutoMovieMotionHumanPreparedLimb[] = [];
  for (const leg of legs) {
    const side: AutoMovieHumanSide = leg.limb === "leftLeg" ? "left" : "right";
    const windows: readonly IHumanShuffleSpan[] = feetWindows.find(
      (foot: IHumanShuffleFootWindows): boolean => foot.side === side,
    )!.windows;
    if (side === shuffle.pivot || (side !== shuffle.first && shuffle.drag) || windows.length === 0) {
      ranged.push(leg);
      continue;
    }
    const fitted: ReturnType<typeof prepareRangedShuffleFoot> = prepareRangedShuffleFoot(context, side, initial.value, leg, windows);
    warnings.push(...(fitted.warnings ?? []));
    if (fitted.success) ranged.push(fitted.value);
    else errors.push(...fitted.errors);
  }
  if (errors.length !== 0) return failure(errors);
  const changed: boolean = ranged.some(
    (leg, index): boolean => leg !== legs[index],
  );
  const fittedRoot: ReturnType<typeof prepareHumanShuffleRoot> = changed
    ? prepareHumanShuffleRoot(context, shuffle, legs, feetWindows, ranged)
    : initial;
  if (!fittedRoot.success) return failure(fittedRoot.errors);
  const root: IAutoMovieMotionHumanPreparedRoot = fittedRoot.value;
  const tracks: readonly IAutoMovieMotionHumanPreparedTrack[] = changed
    ? ranged.flatMap((leg, index): IAutoMovieMotionHumanPreparedTrack[] => [
        placeRangedShuffleLeg(context, root, leg),
        ...(leg === legs[index]
          ? []
          : [prepareRangedShuffleToes(context, pitchOf(legs[index]!), leg)]),
      ])
    : legs;
  // The pivot's toes lie on the floor while its heel is up on the ball: they
  // extend by the heel's rise from the foot's flat entry pitch.
  const pivoted: IAutoMovieMotionHumanPreparedLimb | undefined =
    shuffle.pivot === undefined
      ? undefined
      : legs.find(
          (leg: IAutoMovieMotionHumanPreparedLimb): boolean =>
            leg.limb === (shuffle.pivot === "left" ? "leftLeg" : "rightLeg"),
        );
  const flat: number | undefined =
    shuffle.pivot === undefined
      ? undefined
      : humanFootPitch(shuffle.entry[shuffle.pivot].rotation);
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    tracks: [
      root,
      ...tracks,
      ...(pivoted === undefined || flat === undefined
        ? []
        : [prepareRangedShuffleToes(context, (): number => flat, pivoted)]),
    ],
    contacts: feetWindows.flatMap(
      ({ side, windows }: IHumanShuffleFootWindows): IAutoMovieMotionHumanPreparedContact[] =>
        plantHumanShuffleFoot(shuffle, side, windows, requested.end),
    ),
    events: Array.from(
      { length: shuffle.count },
      (_unused: unknown, k: number): IAutoMovieMotionEvent => ({
        name: `step${k + 1}`,
        time: shuffle.lift + (k + 1) * shuffle.span,
      }),
    ),
  });
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return pathErrors.length === 0
    ? { success: true, value, ...notes }
    : { success: false, value, errors: pathErrors, ...notes };

  function failure(findings: readonly IAutoMovieMotionError[]): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return { success: false, value: null, errors: [...pathErrors, ...findings], ...(warnings.length === 0 ? {} : { warnings }) };
  }
}

/** A leg track's foot pitch by second, degrees, positive toes up. */
function pitchOf(
  leg: IAutoMovieMotionHumanPreparedLimb,
): (time: number) => number {
  const read: ReturnType<typeof prepareReadPreparedRotation> =
    prepareReadPreparedRotation(leg.rotation);
  return (time: number): number => humanFootPitch(read(time));
}
