import {
  AutoMovieEngineKinematics,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArchetypeError,
  IAutoMovieArticulatedRigReader,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedLateralRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedLateralRestPlan";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import { AutoMovieArchetypeQuadrupedSkeleton } from "../../animals/AutoMovieArchetypeQuadrupedSkeleton";
import { prepareQuadrupedRigOrder } from "../quadruped-anatomy/prepareQuadrupedRigOrder";
import { planQuadrupedRestArchetype } from "../quadruped-anatomy/planQuadrupedRestArchetype";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { preparePoseQuadrupedRestFloor } from "../quadruped-footing/preparePoseQuadrupedRestFloor";
import { QuadrupedRecord } from "../quadruped-placement/QuadrupedRecord";
import { copyArchetypePose } from "./copyArchetypePose";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** Insert a supported lateral hold and authored roll into a sternal rest clip. */
export function planQuadrupedLateralRestArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  restParams: AutoMovieArchetypeQuadrupedRestPlan.IParams,
  params: AutoMovieArchetypeQuadrupedLateralRestPlan.IParams,
): IAutoMovieResult<
  AutoMovieArchetypeQuadrupedLateralRestPlan.IClip<Id, D>,
  IAutoMovieArchetypeError,
  AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, D> | null
> {
  const { floorY } = restParams;
  const { turnSeconds, holdSeconds, side, offset, rollDegrees, tuckDegrees } =
    params;
  const errors: IAutoMovieArchetypeError[] = [];
  if (turnSeconds <= 0) refuse("turnSeconds", turnSeconds, "Use a positive duration for each turn.");
  if (holdSeconds < 0) refuse("holdSeconds", holdSeconds, "Use a nonnegative side hold.");
  if (offset < 0) refuse("offset", offset, "Use a nonnegative offset toward the selected side.");
  if (rollDegrees <= 0 || rollDegrees > 180) refuse("rollDegrees", rollDegrees, "Choose a roll in (0, 180] degrees.");
  if (tuckDegrees < 0 || tuckDegrees >= 90) refuse("tuckDegrees", tuckDegrees, "Choose a tuck in [0, 90) degrees.");
  const supported = planQuadrupedRestArchetype(animal, restParams);
  const advisory = supported.warnings === undefined ? {} : { warnings: supported.warnings };
  if (!supported.success)
    return { ...supported, errors: [...supported.errors, ...errors] };
  const rest: AutoMovieArchetypeQuadrupedRestPlan.IClip<Id, D> = supported.value;
  if (errors.length !== 0) return { success: false, value: rest, errors, ...advisory };
  const support: ReturnType<typeof prepareSupport> = prepareSupport(animal);
  const start: number = rest.events.riseStart;
  const sideOn: number = start + turnSeconds;
  const sideOff: number = sideOn + holdSeconds;
  const sternal: number = sideOff + turnSeconds;
  const extended: number = sternal - start;
  const end: number = rest.duration + extended;
  if (!(start < sideOn && sideOn <= sideOff && sideOff < sternal && sternal <= end)) {
    refuse("turnSeconds", turnSeconds, "Choose roll times representable on the prepared rest clock.");
    return { success: false, value: rest, errors, ...advisory };
  }
  const sign: number = side === "left" ? 1 : -1;
  const roll: (angleDeg: number) => IAutoMovieQuaternion =
    AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 0, z: 1 });
  const jerk: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();

  // Both halves join the same independently sampled sternal animal.
  const held: AutoMovieArchetypeQuadrupedRestPlan.ISample<Id, D> =
    rest.sample(start);
  const base: Bound = support(held.animal, rotation(0));
  if (!held.bellySupported || Math.abs(base.lowest - floorY) > 1e-9) {
    refuse("floorY", floorY, "Begin the lateral roll from a sternal pose supported by the floor.");
    return { success: false, value: rest, errors, ...advisory };
  }
  const reader: IAutoMovieArticulatedRigReader<AutoMovieArchetypeQuadrupedBody.Bone> =
    AutoMovieEngineKinematics.prepareArticulatedRig(
      AutoMovieArchetypeQuadrupedSkeleton.prepareOf(held.animal)(held.animal),
    );
  // The reader lists its links in its own order; the neutral frames are at the skeleton's places.
  const neutral: readonly (IAutoMovieTransform | undefined)[] =
    prepareQuadrupedRigOrder(reader.bones).skeleton(reader.demand().read());
  const partCarriers: AutoMovieArchetypeQuadrupedRestPlan.IParams["parts"] = [
    ...restParams.parts,
  ];
  const contactCarriers: AutoMovieArchetypeQuadrupedRestPlan.IParams["contacts"] =
    [...restParams.contacts];
  const lowSide: readonly (readonly AutoMovieArchetypeQuadrupedBody.Bone[])[] =
    [
      AutoMovieArchetypeQuadrupedBody.BONES[
        side === "left" ? "leftFore" : "rightFore"
      ],
      AutoMovieArchetypeQuadrupedBody.BONES[
        side === "left" ? "leftHind" : "rightHind"
      ],
    ];
  const tucked: readonly {
    bone: AutoMovieArchetypeQuadrupedBody.Bone;
    next: AutoMovieArchetypeQuadrupedBody.Bone;
    distal: readonly AutoMovieArchetypeQuadrupedBody.Bone[];
    root: IAutoMovieTransform;
    link: IAutoMovieVector3;
    turn: (angleDeg: number) => IAutoMovieQuaternion;
  }[] = lowSide.map(([bone, next, ...distal]) => {
    const root: IAutoMovieTransform = neutral[AutoMovieArchetypeQuadrupedSkeleton.INDEX[bone!]]!;
    const joint: IAutoMovieTransform = neutral[AutoMovieArchetypeQuadrupedSkeleton.INDEX[next!]]!;
    const link: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      joint.translation,
      root.translation,
    );
    return {
      bone: bone!,
      next: next!,
      distal,
      root,
      link,
      turn: AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.cross(link, { x: -sign, y: 0, z: 0 }),
      ),
    };
  });
  const sideAnimal: AutoMovieArchetype<Id, D> = tuck(1);
  const sidePlacement: IAutoMovieTransform = rotation(1);
  const sideSole: Bound = support(sideAnimal, sidePlacement);
  if (sideSole.body > sideSole.lowest + 1e-9) {
    errors.push(createArchetypeError({
      kind: "articulation", archetype: animal.archetype, axis: "rollDegrees", value: rollDegrees,
      path: "$input.rollDegrees",
      reason: `The ${side} lateral rest at ${rollDegrees} degrees rests on ${sideSole.sites.join(", ")} and leaves the flank ${sideSole.body - sideSole.lowest} m above the floor.`,
      fix: "Choose a roll and tuck that support the flank on the authored side.",
    }));
    return { success: false, value: rest, errors, ...advisory };
  }
  sidePlacement.translation.y = floorY - sideSole.lowest;

  return {
    success: true,
    value: {
      duration: end,
      events: Object.freeze({
        rollStart: start,
        lateralOn: sideOn,
        lateralOff: sideOff,
        sternal,
        standing: rest.events.standing + extended,
      }),
      sample,
    },
    ...advisory,
  };

  function refuse(axis: string, value: number, fix: string): void {
    errors.push(createArchetypeError({
      kind: "parameter", archetype: animal.archetype, axis, value,
      path: `$input.${axis}`,
      reason: `The lateral rest cannot be prepared with this ${axis}.`, fix,
    }));
  }

  /**
   * Turn each proximal bar inward and keep the attached distal fold carried by
   * its endpoint.
   */
  function tuck(amount: number): AutoMovieArchetype<Id, D> {
    const joints: (IAutoMovieTransform | undefined)[] = [...neutral];
    for (const {
      bone,
      next,
      distal,
      root,
      link,
      turn,
    } of tucked) {
      const inward: IAutoMovieQuaternion = turn(tuckDegrees * amount);
      const shift: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        AutoMovieEngineQuaternion.rotateVector(inward, link),
        link,
      );
      joints[AutoMovieArchetypeQuadrupedSkeleton.INDEX[bone]] = {
        ...root,
        rotation: AutoMovieEngineQuaternion.multiply(inward, root.rotation),
      };
      for (const child of [next, ...distal]) {
        const frame: IAutoMovieTransform = neutral[AutoMovieArchetypeQuadrupedSkeleton.INDEX[child]]!;
        joints[AutoMovieArchetypeQuadrupedSkeleton.INDEX[child]] = {
          ...frame,
          translation: AutoMovieEngineVector3.add(frame.translation, shift),
        };
      }
    }
    return AutoMovieArchetypeQuadrupedSkeleton.apply(
      held.animal,
      neutral,
      joints,
      partCarriers,
      contactCarriers,
    );
  }

  /**
   * Map the explicit rotation fraction to a reflected, reversible path.
   */
  function rotation(amount: number): IAutoMovieTransform {
    return {
      translation: { x: sign * offset * amount, y: 0, z: 0 },
      rotation: roll(-sign * rollDegrees * amount),
      scale: { x: 1, y: 1, z: 1 },
    };
  }

  /**
   * Return one stateless composable rest frame on the expanded time line.
   */
  function sample(
    t: number,
  ): AutoMovieArchetypeQuadrupedLateralRestPlan.ISample<Id, D> {
    if (t < 0 || t > end)
      throw new RangeError(
        "Lateral rest time lies outside the authored clip",
      );
    if (t < start || t >= sternal) {
      const original: AutoMovieArchetypeQuadrupedRestPlan.ISample<Id, D> =
        rest.sample(t < start ? t : Math.min(rest.duration, t - extended));
      const placement: IAutoMovieTransform = AutoMovieArchetypeFrame.upright({
        x: 0,
        y: 0,
        z: 0,
      });
      return {
        kind: "lateral",
        animal: original.animal,
        placement,
        support: support(original.animal, placement).sites,
        phase: original.phase,
      };
    }
    const entering: boolean = t < sideOn;
    const holding: boolean = t >= sideOn && t < sideOff;
    if (holding || t === sideOff)
      return {
        kind: "lateral",
        animal: copyArchetypePose(sideAnimal),
        placement: AutoMovieArchetypeFrame.copy(sidePlacement),
        support: [...sideSole.sites],
        phase: holding ? "lateral" : "rolling-to-sternum",
      };
    const fraction: number = entering
      ? jerk.profile((t - start) / turnSeconds).s
      : jerk.profile((sternal - t) / turnSeconds).s;
    const animal: AutoMovieArchetype<Id, D> = tuck(fraction);
    const placement: IAutoMovieTransform = rotation(fraction);
    const bound: Bound = support(animal, placement);
    placement.translation.y = floorY - bound.lowest;
    return {
      kind: "lateral",
      animal,
      placement,
      support: bound.sites,
      phase: entering ? "rolling-to-side" : "rolling-to-sternum",
    };
  }
}

/**
 * The low surface heights and all coincident lowest part ids.
 */
interface Bound {
  /**
   * Lowest supported surface before vertical placement, metres.
   */
  lowest: number;
  /**
   * Lowest of the trunk and hindquarters surfaces, metres.
   */
  body: number;
  /**
   * Parts supplying the lowest support.
   */
  sites: readonly string[];
}

/**
 * Find the exact set support over the transformed rigid solids.
 */
function prepareSupport(
  animal: Pick<
    AutoMovieArchetype,
    "archetype" | "record" | "parts" | "convexCells" | "spans"
  >,
): (
  posed: Pick<AutoMovieArchetype, "parts">,
  placement: IAutoMovieTransform,
) => Bound {
  const floors: ReturnType<typeof preparePoseQuadrupedRestFloor> =
    preparePoseQuadrupedRestFloor(animal);
  // The body is the barrel its producer published.
  const barrel: AutoMovieArchetypeQuadrupedBody.IBarrel =
    QuadrupedRecord(animal).barrel;
  return (posed: Pick<AutoMovieArchetype, "parts">, placement: IAutoMovieTransform): Bound => {
    let lowest: number = Infinity;
    let body: number = Infinity;
    const bounds: ISupportBound[] = [];
    for (const [index, part] of posed.parts.entries()) {
      if (part.transform === null)
        throw new RangeError(`Lateral rest requires a posed part ${part.id}`);
      const height: number = floors[index]!(
        part,
        AutoMovieArchetypeFrame.compose(placement, part.transform),
      );
      lowest = Math.min(height, lowest);
      if (Object.hasOwn(barrel, part.id)) body = Math.min(body, height);
      bounds.push({ id: part.id, height });
    }
    if (lowest === Infinity || body === Infinity)
      throw new RangeError("Lateral rest requires the actual supported body");
    return {
      lowest,
      body,
      sites: bounds
        .filter(
          (bound: ISupportBound): boolean =>
            Math.abs(bound.height - lowest) <= 1e-9,
        )
        .map((bound: ISupportBound): string => bound.id),
    };
  };
}

interface ISupportBound {
  id: string;
  height: number;
}
