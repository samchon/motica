import { AutoMovieEngineLoftSectionNative } from "@automovie/engine";
import type {
  AutoMovieVector3Tuple,
  IAutoMovieHumanBreastConnection,
  IAutoMovieHumanGlutealParent,
  IAutoMovieHumanMassSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanResultFailure } from "../../result/humanResultFailure";
import { humanGlutealParentTrunkOnly } from "../../trunk/gluteal-parent/humanGlutealParentTrunkOnly";
import type { IHumanBreastConnectionContact } from "./IHumanBreastConnectionContact";

/**
 * Find a common interior root plane using the parent source at every tested
 * footprint phase, with bounded refinement.
 */
export function humanBreastConnectionCreate(
  input: IAutoMovieHumanBreastConnection.IInput,
): IAutoMovieResult<IAutoMovieHumanBreastConnection.IConnection, IAutoMovieGeometryError, null> {
  if (!input.footprint.every((edge: number): boolean => edge > 0))
    return humanResultFailure(
      "Breast contact needs a positive own footprint",
      "$input.footprint",
      input.footprint,
      "positive footprint edges",
      "construction",
    );
  const parentResult: IAutoMovieResult<IAutoMovieHumanGlutealParent.IParent, IAutoMovieGeometryError, null> =
    humanGlutealParentTrunkOnly(input.trunk);
  if (!parentResult.success) return parentResult;
  const parent: IAutoMovieHumanGlutealParent.IParent = parentResult.value;
  const centreResult: IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> =
    parent.chord(input.target[1], input.target[2]);
  if (!centreResult.success) return centreResult;
  const centre: IAutoMovieHumanGlutealParent.IChord[] = centreResult.value;
  if (centre.length !== 1)
    return humanResultFailure(
      "Breast apex has no unique actual parent AP chord",
      "$input.target",
      input.target,
      "one admitted axial parent chord",
      "construction",
    );
  const wall: AutoMovieVector3Tuple = [
    centre[0]!.front.x,
    input.target[1],
    input.target[2],
  ];
  const amplitude: number = input.target[0] - wall[0];
  if (amplitude <= 0)
    return humanResultFailure(
      "Breast public apex leaves no positive local AP projection",
      "$input.target",
      input.target,
      "an apex above its actual parent",
      "construction",
    );
  const extents: number[] = [
    input.footprint[0],
    input.footprint[input.lateral === 1 ? 3 : 1],
    input.footprint[2],
    input.footprint[input.lateral === 1 ? 1 : 3],
  ];
  const shape: ReturnType<typeof AutoMovieEngineLoftSectionNative.phase> =
    AutoMovieEngineLoftSectionNative.phase({
      extents,
      shoulders: [
        input.shoulder,
        input.shoulder,
        input.shoulder,
        input.shoulder,
      ],
    });
  if (!shape.success) return shape;
  const phase: typeof shape.value = shape.value;
  function read(phi: number): IAutoMovieResult<IHumanBreastConnectionContact, IAutoMovieGeometryError, null> {
    const sampled: ReturnType<typeof phase> = phase(phi);
    if (!sampled.success) return sampled;
    const local: typeof sampled.value.p = sampled.value.p;
    const y: number = wall[1] + local[0];
    const z: number = wall[2] - local[1];
    const chords: IAutoMovieResult<IAutoMovieHumanGlutealParent.IChord[], IAutoMovieGeometryError, null> =
      parent.chord(y, z);
    if (!chords.success) return chords;
    return chords.value.length === 1
      ? { success: true, value: { y, z, chord: chords.value[0]! } }
      : humanResultFailure(
        "Breast footprint has no unique actual parent chord",
        "$input.footprint",
        { phase: phi, y, z },
        "one parent chord at the footprint phase",
        "construction",
      );
  }
  let previous: [number, number] | null = null;
  for (let count: number = 32; count <= 1024; count *= 2) {
    let lower: number = -Infinity;
    let upper: number = wall[0];
    for (let k: number = 0; k < count; k++) {
      const contact: IAutoMovieResult<IHumanBreastConnectionContact, IAutoMovieGeometryError, null> = read(
        (2 * Math.PI * k) / count,
      );
      if (!contact.success) return contact;
      lower = Math.max(lower, contact.value.chord.back.x);
      upper = Math.min(upper, contact.value.chord.front.x);
    }
    if (Math.abs(lower) === Infinity || Math.abs(upper) === Infinity || upper <= lower)
      return humanResultFailure(
        `Breast footprint has no common internal AP interval [${lower},${upper}]`,
        "$input.footprint",
        { lower, upper },
        "a common internal AP interval",
        "construction",
      );
    if (
      previous !== null &&
      Math.max(
        Math.abs(lower - previous[0]),
        Math.abs(upper - previous[1]),
      ) <= 1e-3
    ) {
      const root: AutoMovieVector3Tuple = [
        (lower + upper) / 2,
        wall[1],
        wall[2],
      ];
      return {
        success: true,
        value: {
          parent,
          wall,
          normal: [1, 0, 0],
          amplitude,
          root,
          embed: wall[0] - root[0],
          rootInterval: [lower, upper],
          phases: count,
          contact(
            phi: number,
          ): IAutoMovieResult<IAutoMovieHumanMassSource.IContact, IAutoMovieGeometryError, null> {
            const value: IAutoMovieResult<
              IHumanBreastConnectionContact,
              IAutoMovieGeometryError,
              null
            > = read(phi);
            if (!value.success) return value;
            const { y, z, chord }: IHumanBreastConnectionContact = value.value;
            return root[0] >= chord.back.x && root[0] <= chord.front.x
              ? { success: true, value: { point: [root[0], y, z], chord } }
              : humanResultFailure(
                "Breast root leaves its actual parent at this phase",
                "$input.footprint",
                phi,
                "a root inside the actual parent at the phase",
                "construction",
              );
          },
        },
      };
    }
    previous = [lower, upper];
  }
  return humanResultFailure(
    "Breast root phase refinement did not reach its declared numerical accuracy",
    "$input.footprint",
    input.footprint,
    "a root that resolves within the phase tolerance",
    "construction",
  );
}
