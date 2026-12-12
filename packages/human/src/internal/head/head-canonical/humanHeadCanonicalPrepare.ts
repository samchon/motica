import {
  AutoMovieEngineViewCurves,
  AutoMovieEngineViewLoft,
} from "@automovie/engine";
import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanEar,
  IAutoMovieHumanHeadCanonical,
  IAutoMovieHumanHeadEarFrame,
  IAutoMovieHumanHeadEarPlate,
  IAutoMovieHumanHeadLayout,
  IAutoMovieHumanHeadTape,
  IAutoMovieHumanNeckConstruction,
  IAutoMovieHumanNeckSource,
  IAutoMovieHumanPair,
  IAutoMovieResult,
  IAutoMovieViewCurves,
  IAutoMovieViewPart,
} from "@automovie/interface";

import { humanNeckConstructionDefine } from "../../neck/neck-construction/humanNeckConstructionDefine";
import { humanResultFailure } from "../../result/humanResultFailure";
import { humanHeadCaliperClose } from "../head-caliper/humanHeadCaliperClose";
import { humanHeadEarFrameOf } from "../head-ear-frame/humanHeadEarFrameOf";
import { humanHeadEarPlateOf } from "../head-ear-plate/humanHeadEarPlateOf";
import { HUMAN_HEAD_MASS_PART_ORDER } from "../head-mass-part/HUMAN_HEAD_MASS_PART_ORDER";
import { HUMAN_HEAD_MASS_PART_SAMPLES } from "../head-mass-part/HUMAN_HEAD_MASS_PART_SAMPLES";
import { HUMAN_HEAD_MASS_PART_SPACING } from "../head-mass-part/HUMAN_HEAD_MASS_PART_SPACING";
import { humanHeadMassSourcePrepare } from "../head-mass-source/humanHeadMassSourcePrepare";
import { humanHeadNeckLayoutCreate } from "../head-neck-layout/humanHeadNeckLayoutCreate";
import { humanHeadTapeClose } from "../head-tape/humanHeadTapeClose";

/**
 * Prepare the shared family without forcing an unused upper tape solve.
 *
 * @evidence contracts/common.md#principled-implementation Calipers and original guides precede the independent cranial fullness choice; the existing lower restriction is invariant across that family.
 * @evidence contracts/common.md#clear-and-simple-design A call-owned lower supplier and full-source supplier share one immutable family.
 * @evidence contracts/common.md#prohibited-implementation-shortcuts Neither guides nor lower adapter are presented as a closed complete head, and an upper failure remains an original error.
 * @evidence contracts/common.md#meaningful-documentation Full head/top/raw requests must consume closed(); lower-only records can use the preserved layout, axis and explicit interval.
 * @evidence contracts/performance.md#efficient-algorithms Only caliper and original-guide preparations run eagerly; bounded upper closure and lower loft run on their respective explicit first demands.
 * @evidence contracts/performance.md#reuse-equivalent-work Both suppliers borrow the same base source and placement laws and retain only their actual requested results.
 * @evidence contracts/performance.md#bound-retention-and-release-resources All retained objects belong to this preparation; no global source or person cache is introduced.
 */
export function humanHeadCanonicalPrepare(
  input: IAutoMovieHumanHeadLayout,
  bottom: number | undefined,
  ears: IAutoMovieHumanPair<IAutoMovieHumanEar>,
  places?: IAutoMovieHumanHeadCanonical.IOfPlaces,
): IAutoMovieResult<IAutoMovieHumanHeadCanonical.IPrepared, IAutoMovieGeometryError, null> {
  const start: number = performance.now();
  const placement: ReturnType<typeof humanHeadNeckLayoutCreate> =
    places?.neckOriginal === undefined
      ? humanHeadNeckLayoutCreate(
      input,
      bottom,
      HUMAN_HEAD_MASS_PART_SPACING,
      places?.tragion,
        )
      : { success: true, value: places.neckOriginal };
  if (!placement.success) return { ...placement, value: null };
  const authored = placement.value;
  if (
    places?.neckOriginal !== undefined &&
    (authored.layout !== input ||
      (authored.definition !== null &&
        authored.definition.input.bottom !== bottom))
  )
    throw new Error(
      "Shared original neck preparation does not own this head layout/bottom",
    );
  const caliperStart: number = performance.now();
  const plan: IAutoMovieHumanHeadLayout = humanHeadCaliperClose(
    authored.layout,
    bottom,
    places?.faceExponent,
  );
  const caliperDone: number = performance.now();
  const caliperMilliseconds: number = caliperDone - start;
  const attachmentStart: number = performance.now();
  const mass: (power?: number) => IAutoMovieViewPart =
    humanHeadMassSourcePrepare(
      plan,
      {
        spacing: HUMAN_HEAD_MASS_PART_SPACING,
        order: HUMAN_HEAD_MASS_PART_ORDER,
        samples: HUMAN_HEAD_MASS_PART_SAMPLES,
      },
      places?.faceExponent,
      bottom,
    );
  const base: IAutoMovieViewPart = mass(plan.cranialTapePower);
  const curves: IAutoMovieViewCurves.IResult =
    AutoMovieEngineViewCurves.create(base);
  const baseMilliseconds: number = performance.now() - attachmentStart;
  let completed: IAutoMovieHumanHeadCanonical.IOutput | undefined;
  let attempt: IAutoMovieHumanHeadCanonical.IClosureAttempt = Object.freeze({
    type: "unrequested",
  });
  let lower:
    | IPrepareLower
    | undefined;
  let lowerOriginal:
    | IPrepareLowerOriginal
    | undefined;
  function lowerSource(
    placement: IAutoMovieHumanNeckSource.IOutput,
  ): IAutoMovieViewPart {
    if (placement.head.backLevel > plan.nasion)
      throw new Error(
        "Canonical lower interval must stay within the tape-invariant material below nasion",
      );
    if (lowerOriginal !== undefined) {
      if (lowerOriginal.placement !== placement)
        throw new Error(
          "Canonical lower interval belongs to a different immutable placement context",
        );
      return lowerOriginal.part;
    }
    const part: IAutoMovieViewPart = humanNeckConstructionDefine(
      base,
      placement,
    );
    lowerOriginal = { placement, part };
    return part;
  }
  function closed(): IAutoMovieHumanHeadCanonical.IOutput {
    if (completed !== undefined) return completed;
    if ("success" in attempt && !attempt.success) throw attempt.errors[0]!.value;
    try {
      const earStart: number = performance.now();
      const attachments: [number, number][] = (
        ["left", "right"] as const
      ).map((side: "left" | "right"): [number, number] => {
        const frame: IAutoMovieHumanHeadEarFrame.IFrame =
          humanHeadEarFrameOf(
            plan,
            base,
            side === "left" ? 1 : -1,
            ears[side],
            places?.ears?.[side],
          );
        const plate: IAutoMovieHumanHeadEarPlate.IOutput =
          humanHeadEarPlateOf(plan, base, frame, side);
        const point: [number, number, number] = plate.point(
          plate.attachment,
          false,
        );
        return [point[0], point[1]];
      });
      const attachmentMilliseconds: number =
        baseMilliseconds + performance.now() - earStart;
      const tapeStart: number = performance.now();
      const tape: IAutoMovieHumanHeadTape.IResult =
        humanHeadTapeClose(
          plan,
          (
            power: number,
          ): {
            plan: IAutoMovieHumanHeadLayout;
            part: IAutoMovieViewPart;
          } => {
            const changed: IAutoMovieHumanHeadLayout = {
              ...plan,
              cranialTapePower: power,
            };
            return {
              plan: changed,
              part: mass(power),
            };
          },
          attachments,
        );
      completed = {
        tape,
        caliperMilliseconds,
        attachmentMilliseconds,
        tapeMilliseconds: performance.now() - tapeStart,
      };
      attempt = Object.freeze({ success: true as const, value: completed });
      return completed;
    } catch (error: unknown) {
      attempt = Object.freeze(humanResultFailure(
        error instanceof Error ? error.message : String(error),
        "$input.layout", error, "a layout that admits full cranial closure", "construction",
      ));
      throw error;
    }
  }
  const value: IAutoMovieHumanHeadCanonical.IPrepared = {
    layout: plan,
    preparationMilliseconds: Object.freeze({
      ...authored.milliseconds,
      cranialCaliper: caliperDone - caliperStart,
      massAndGuides: baseMilliseconds,
    }),
    guides: {
      name: base.name,
      axis: base.axis,
      stations: base.stations,
      front: base.front,
      side: base.side,
      ...(base.pole === undefined ? {} : { pole: base.pole }),
    },
    curves,
    closed,
    tapeInvariant: { plan, part: base },
    lowerSource,
    get closureAttempt(): IAutoMovieHumanHeadCanonical.IClosureAttempt {
      return attempt;
    },
    get result(): IAutoMovieHumanHeadCanonical.IOutput | null {
      return completed ?? null;
    },
    lower: (
      placement: IAutoMovieHumanNeckSource.IOutput,
    ): IAutoMovieHumanNeckConstruction.IOutput => {
      if (placement.head.backLevel > plan.nasion)
        throw new Error(
          "Canonical lower interval must stay within the tape-invariant material below nasion",
        );
      if (lower !== undefined) {
        if (lower.placement !== placement)
          throw new Error(
            "Canonical lower interval belongs to a different immutable placement context",
          );
        return lower.value;
      }
      const part: IAutoMovieViewPart = lowerSource(placement);
      const value: IAutoMovieHumanNeckConstruction.IOutput = {
        part,
        loft: AutoMovieEngineViewLoft.create(part),
      };
      lower = { placement, value };
      return value;
    },
  };
  return { success: true, value };
}

interface IPrepareLower {
  placement: IAutoMovieHumanNeckSource.IOutput;
  value: IAutoMovieHumanNeckConstruction.IOutput;
}

interface IPrepareLowerOriginal {
  placement: IAutoMovieHumanNeckSource.IOutput;
  part: IAutoMovieViewPart;
}
