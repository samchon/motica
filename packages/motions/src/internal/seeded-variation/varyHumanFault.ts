import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
  IAutoMovieMotionHumanSkill,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResult,
} from "@automovie/interface";

import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { readHumanVariationRange as read } from "./readHumanVariationRange";
import { varyHumanQuantity as quantity } from "./varyHumanQuantity";

/** Apply a sampled fault to the matching prepared command. */
export function varyHumanFault(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanVariation.IFaultProps,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const declared: readonly IAutoMovieMotionHumanVariation.IFault[] =
    (props.discipline ?? context.discipline)?.faults ?? [];
  const found: IAutoMovieMotionHumanVariation.IFault | undefined =
    declared.find(
      (f: IAutoMovieMotionHumanVariation.IFault): boolean =>
        f.key === props.key,
    );
  if (found === undefined)
    return refuseHumanMotion({
      kind: "parameter",
      performer: context.subject,
      axis: "key",
      value: props.key,
      feasible: {
        kind: "alternatives",
        values: declared.map(
          (f: IAutoMovieMotionHumanVariation.IFault): string => f.key,
        ),
      },
      reason: `the discipline declares no fault "${props.key}"`,
      fix: "declare the fault in the discipline's faults, or name a declared one",
    }, context.offset);
  const part: IAutoMovieMotionHumanPreparedPart = props.part;
  if (
    part.events.length !== 0 ||
    part.contacts.length !== 0 ||
    part.claims.length !== 0 ||
    part.holds.length !== 0 ||
    part.wears.length !== 0 ||
    part.mounts.length !== 0 ||
    part.drives.length !== 0 ||
    part.launches.length !== 0 ||
    part.cues.length !== 0 ||
    part.weapons.length !== 0 ||
    part.forces.length !== 0 ||
    part.limits.length !== 0 ||
    part.wields !== undefined ||
    (part.modifiers?.length ?? 0) !== 0 ||
    part.flights !== 0 ||
    part.ends !== undefined ||
    part.tracks.some(
      ({ type }: IAutoMovieMotionHumanPreparedTrack): boolean =>
        type === "limb" || type === "prop" || type === "aim",
    )
  )
    return refuseHumanMotion({
      kind: "parameter",
      performer: context.subject,
      axis: "part",
      value: props.key,
      reason: `the fault "${props.key}" carries more than tracks, which a weight cannot scale`,
      fix: "build the fault's shape from tracks only",
    }, context.offset);
  const skill: IAutoMovieMotionHumanSkill = props.skill ?? context.skill;
  const strength: number = Math.min(
    1,
    Math.max(
      0,
      quantity(context, { range: { ...found.weight, style: 1 }, skill })
        .value,
    ),
  );
  const chance: number =
    found.chance === undefined ? 1 : read(skill, found.chance);
  const appears: boolean =
    context.random(`variation/${props.key}/chance`).float(0) < chance;
  const weight: number = appears ? strength : 0;
  // A weight scales a track's weight curve, a polynomial, coefficient by
  // coefficient; a track at full weight takes the weight as one held key.
  const value: IAutoMovieMotionHumanPreparedPart = {
    ...part,
    tracks:
      weight === 0
        ? []
        : part.tracks.map(
            (
              track: IAutoMovieMotionHumanPreparedTrack,
            ): IAutoMovieMotionHumanPreparedTrack => ({
              ...track,
              weight:
                track.weight === undefined
                  ? prepareHumanCurve({
                      type: "scalar",
                      keys: [{ type: "stop", time: track.start, value: weight }],
                    })
                  : {
                      ...track.weight,
                      coefficients: track.weight.coefficients.map(
                        (value: number): number => value * weight,
                      ),
                    },
            }),
          ),
    inputs: weight === 0 ? [] : part.inputs,
    variations: [
      ...part.variations,
      {
        key: `${props.key}.weight`,
        value: weight,
        source: found.weight.source,
      },
      {
        key: `${props.key}.chance`,
        value: chance,
        source: (found.chance ?? found.weight).source,
      },
    ],
  };
  return { success: true, value };
}
