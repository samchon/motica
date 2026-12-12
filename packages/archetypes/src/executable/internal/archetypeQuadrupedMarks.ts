import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieMark,
  IAutoMovieModelPart,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import { AutoMovieArchetypeQuadrupedSkeleton } from "../../animals/AutoMovieArchetypeQuadrupedSkeleton";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedBarrelBar } from "../../internal/quadruped-anatomy/IQuadrupedBarrelBar";
import { findQuadrupedBarrel } from "../../internal/quadruped-anatomy/findQuadrupedBarrel";
import { preparePoseQuadrupedRestFloor } from "../../internal/quadruped-footing/preparePoseQuadrupedRestFloor";
import { prepareQuadrupedRestFloor } from "../../internal/quadruped-footing/prepareQuadrupedRestFloor";

/**
 * Prepare quadruped bone, attachment, sole and floor observations.
 *
 * @param reference Immutable neutral source, absent for unrelated rides.
 * @returns Marks for one posed model, named scene anchor and optional
 *   same-sample producer terminal goals. Non-quadrupeds produce none.
 * @throws {RangeError} For an incomplete source or a missing or non-bar posed
 *   bone.
 */
export function archetypeQuadrupedMarks(
  reference: AutoMovieArchetype | undefined,
): (
  animal: AutoMovieArchetype,
  path: string,
  goals?: ReadonlyMap<AutoMovieArchetypeQuadrupedBody.Bone, IAutoMovieVector3>,
) => readonly IAutoMovieMark[] {
  if (
    reference === undefined ||
    !reference.parts.some(
      (part: IAutoMovieModelPart): boolean => part.id === "leftForeHumerus",
    )
  )
    return (): readonly IAutoMovieMark[] => [];
  const rig: IAutoMovieArticulatedRig<AutoMovieArchetypeQuadrupedBody.Bone> =
    AutoMovieArchetypeQuadrupedSkeleton.prepareOf(reference)(reference);
  const floors: ReturnType<typeof preparePoseQuadrupedRestFloor> =
    preparePoseQuadrupedRestFloor(reference);

  return (
    animal: AutoMovieArchetype,
    path: string,
    goals?: ReadonlyMap<
      AutoMovieArchetypeQuadrupedBody.Bone,
      IAutoMovieVector3
    >,
  ): readonly IAutoMovieMark[] => {
    const parts: Map<string, IAutoMovieModelPart> = new Map(
      animal.parts.map(
        (part: IAutoMovieModelPart): [string, IAutoMovieModelPart] => [
          part.id,
          part,
        ],
      ),
    );
    const bars: Map<AutoMovieArchetypeQuadrupedBody.Bone, Bar> = new Map(
      rig.bones.map(
        (
          bone: (typeof rig.bones)[number],
        ): [AutoMovieArchetypeQuadrupedBody.Bone, Bar] => [
          bone.bone,
          barrel(animal, bone.bone) ?? bar(parts.get(bone.bone)),
        ],
      ),
    );
    const marks: IAutoMovieMark[] = [];
    const bones: number[] = [];
    const joints: number[] = [];
    let scale: number = 1;
    for (const current of bars.values()) {
      bones.push(...xyz(current.from), ...xyz(current.to));
      joints.push(...xyz(current.from));
      scale = Math.max(
        scale,
        ...xyz(current.from).map(Math.abs),
        ...xyz(current.to).map(Math.abs),
      );
    }
    const epsilon: number = 256 * Number.EPSILON * scale;
    marks.push(
      mark("bone", "Actual bar axes", 0x2761c3, false, {
        type: "segments",
        points: bones,
      }),
    );
    marks.push(
      mark("joint", "Actual generic joint origins", 0x8844bb, false, {
        type: "points",
        points: joints,
      }),
    );

    for (const node of rig.bones) {
      if (node.parent === null) continue;
      const parent: Bar = bars.get(node.parent)!;
      const current: Bar = bars.get(node.bone)!;
      const expected: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        parent.frame.translation,
        AutoMovieEngineQuaternion.rotateVector(
          parent.frame.rotation,
          node.rest.translation,
        ),
      );
      const gap: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(expected, current.from),
      );
      marks.push(
        mark(
          `attachment/${node.bone}`,
          "Parent attachment error; flagged above binary64 roundoff",
          0xe28318,
          gap > epsilon,
          {
            type: "segments",
            points: [...xyz(expected), ...xyz(current.from)],
          },
        ),
      );
      marks.push(
        mark(
          `attachment-goal/${node.bone}`,
          "Neutral attachment carried by current parent",
          0x0f998d,
          gap > epsilon,
          { type: "points", points: xyz(expected) },
        ),
      );
    }

    const cells: AutoMovieArchetype["convexCells"] = animal.convexCells;
    // The rulers report exact heights at each solid's horizontal centre.
    for (const [index, part] of animal.parts.entries()) {
      const height: number = floors[index]!(part, part.transform);
      if (!Number.isFinite(height)) continue;
      const centre: IAutoMovieVector3 = part.transform!.translation;
      marks.push(
        mark(
          `floor/${part.id}`,
          "Actual lowest-height ruler to floor zero",
          0x8a6722,
          height < -epsilon,
          {
            type: "segments",
            points: [centre.x, 0, centre.z, centre.x, height, centre.z],
          },
        ),
      );
    }
    for (const limb of AutoMovieArchetypeQuadrupedBody.LIMBS) {
      const terminal: AutoMovieArchetypeQuadrupedBody.Bone =
        AutoMovieArchetypeQuadrupedBody.BONES[limb][3]!;
      const part: IAutoMovieModelPart = parts.get(terminal)!;
      const height: number = prepareQuadrupedRestFloor(part, cells)(
        part.transform,
      );
      marks.push(
        mark(
          `sole/${limb}`,
          "Actual terminal surface support in -Y",
          0x159947,
          height < -epsilon,
          { type: "points", points: xyz(sole(part)) },
        ),
      );
    }
    for (const [bone, target] of goals ?? []) {
      const actual: Bar | undefined = bars.get(bone);
      if (actual === undefined)
        throw new RangeError(`No actual bar for inspection goal ${bone}`);
      const gap: number = AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(actual.to, target),
      );
      marks.push(
        mark(
          `effector-goal/${bone}`,
          "Producer-declared terminal axis goal",
          0x2aa5b9,
          gap > epsilon,
          { type: "points", points: xyz(target) },
        ),
      );
      marks.push(
        mark(
          `effector-gap/${bone}`,
          "Actual terminal-axis error from producer goal",
          0xbe3293,
          gap > epsilon,
          { type: "segments", points: [...xyz(target), ...xyz(actual.to)] },
        ),
      );
    }
    return marks;

    /*
     * Keep every diagnostic in its model's frame and stable named mark family.
     */
    function mark(
      suffix: string,
      label: string,
      color: number,
      flagged: boolean,
      shape: IAutoMovieMark["shape"],
    ): IAutoMovieMark {
      return {
        path: `${path}/rig/${suffix}`,
        anchor: path,
        kind: `rig/${suffix.split("/")[0]}`,
        label,
        color,
        flagged,
        shape,
      };
    }
  };
}

/*
 * A primitive's two axis endpoints and joint frame, in model metres.
 */
interface Bar {
  /*
   * Lower local-Y endpoint: the generic joint origin.
   */
  from: IAutoMovieVector3;
  /*
   * Upper local-Y endpoint: the bar's distal axis end.
   */
  to: IAutoMovieVector3;
  /*
   * Rigid frame at from, with the part rotation.
   */
  frame: IAutoMovieTransform;
}

/*
 * The barrel its producer published of a part, at the part's current frame;
 * undefined for a part the record publishes no barrel of.
 */
function barrel(animal: AutoMovieArchetype, id: string): Bar | undefined {
  const posed: IQuadrupedBarrelBar | undefined = findQuadrupedBarrel(
    animal,
    id,
  );
  return posed === undefined
    ? undefined
    : {
        from: posed.from,
        to: posed.to,
        frame: { ...posed.frame, translation: posed.from },
      };
}

/*
 * Decode the part directly so a disconnected posed chain remains observable.
 * A bar is a rod along its local Y, or a plate (an ear) laid along it.
 */
function bar(part: IAutoMovieModelPart | undefined): Bar {
  if (
    part === undefined ||
    part.transform === null ||
    part.geometry.type !== "primitive" ||
    (part.geometry.shape.type !== "cylinder" &&
      part.geometry.shape.type !== "capsule" &&
      part.geometry.shape.type !== "box")
  )
    throw new RangeError(
      "Quadruped inspection requires each actual transformed bar",
    );
  const frame: IAutoMovieTransform = part.transform;
  const half: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    frame.rotation,
    {
      x: 0,
      y: part.geometry.shape.height / 2,
      z: 0,
    },
  );
  const from: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    frame.translation,
    half,
  );
  return {
    from,
    to: AutoMovieEngineVector3.add(frame.translation, half),
    frame: { ...frame, translation: from },
  };
}

/*
 * Copy a model-metre point into the native mark's packed coordinate convention.
 */
function xyz(point: IAutoMovieVector3): number[] {
  return [point.x, point.y, point.z];
}

/*
 * The cylinder rim or capsule support in -Y, rather than an axis-end proxy.
 */
function sole(part: IAutoMovieModelPart): IAutoMovieVector3 {
  if (
    part.geometry.type !== "primitive" ||
    (part.geometry.shape.type !== "cylinder" &&
      part.geometry.shape.type !== "capsule")
  )
    throw new RangeError(
      "Quadruped sole inspection requires an actual cylinder or capsule",
    );
  const shape: typeof part.geometry.shape = part.geometry.shape;
  const current: Bar = bar(part);
  const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    current.frame.rotation,
    { x: 0, y: 1, z: 0 },
  );
  const end: IAutoMovieVector3 = axis.y > 0 ? current.from : current.to;
  if (shape.type === "capsule") return { ...end, y: end.y - shape.radius };
  const projected: IAutoMovieVector3 = {
    x: axis.x * axis.y,
    y: axis.y * axis.y - 1,
    z: axis.z * axis.y,
  };
  const length: number = AutoMovieEngineVector3.length(projected);
  return length === 0
    ? { ...end }
    : AutoMovieEngineVector3.add(
        end,
        AutoMovieEngineVector3.scale(projected, shape.radius / length),
      );
}
