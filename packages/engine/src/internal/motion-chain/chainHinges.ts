import type {
  IAutoMovieArticulatedRig,
  IAutoMovieArticulatedRigReader,
  IAutoMovieJointContinuous,
  IAutoMovieJointRevolute,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineQuaternion } from "../../math/AutoMovieEngineQuaternion";
import { AutoMovieEngineVector3 } from "../../math/AutoMovieEngineVector3";
import type { IAutoMovieEngineMotionChainHinges } from "../../motion/IAutoMovieEngineMotionChainHinges";
import type { IAutoMovieEngineMotionChainWave } from "../../motion/IAutoMovieEngineMotionChainWave";
import type { IKernelRefusal } from "../motion-validation/IKernelRefusal";
import { prepareArticulatedRig } from "../articulated-rig/prepareArticulatedRig";
import { FILM_REFINEMENT } from "../film-tolerance/FILM_REFINEMENT";
import { FILM_REFINEMENT_ANGLE } from "../film-tolerance/FILM_REFINEMENT_ANGLE";
import { refuseKernel } from "../motion-validation/refuseKernel";
import { shortestDegrees } from "../scalar-arithmetic/scalarArithmetic/shortestDegrees";
import { chainWave } from "./chainWave";

/**
 * Bind a bending wave to a rig's chain of hinges.
 *
 * Every link of the wave turns about one normal, `+Z × side`, so the chain
 * moves in the plane square to it: a hinge turned about that normal plays the
 * turn between the links on either side of it, and the root plays the first
 * link's turn about the chain's head. At rest each hinge lies on the root's
 * `-Z` line from the head, its height along the normal free, at the station the
 * wave's links give. Each hinge's travel over the whole wave, from the wave's
 * own turn ranges, must lie within its range, so no read leaves it.
 */
export function chainHinges<Link extends string>(
  props: IAutoMovieEngineMotionChainHinges<Link>,
):
  | IAutoMovieResult.ISuccess<
      IAutoMovieEngineMotionChainHinges.IPrepared<Link>,
      never
    >
  | IKernelRefusal<IAutoMovieEngineMotionChainHinges.RefusalKind> {
  const { rig, hinges, wave } = props;
  const prepared:
    | IAutoMovieResult.ISuccess<IAutoMovieEngineMotionChainWave.IPrepared, never>
    | IKernelRefusal<IAutoMovieEngineMotionChainWave.RefusalKind> =
    chainWave(wave);
  if (!prepared.success) return prepared;
  if (hinges.length !== wave.links.length - 1)
    return refuseKernel(
      "links",
      "hinges",
      hinges.length,
      "Name one hinge between each two of the wave's links.",
      {
        minimum: wave.links.length - 1,
        maximum: wave.links.length - 1,
        unit: "hinges",
      },
    );

  const bones: ReadonlyMap<Link, IAutoMovieArticulatedRig.IBone<Link>> =
    new Map(rig.bones.map((bone) => [bone.bone, bone]));
  const root: Link | undefined = rig.bones.find(
    (bone): boolean => bone.parent === null,
  )?.bone;
  const joints: (IAutoMovieJointRevolute | IAutoMovieJointContinuous)[] = [];
  for (const [k, link] of hinges.entries()) {
    const bone: IAutoMovieArticulatedRig.IBone<Link> | undefined =
      bones.get(link);
    const joint: IAutoMovieArticulatedRig.IBone<Link>["joint"] | undefined =
      bone?.joint;
    if (
      bone === undefined ||
      joint === undefined ||
      bone.parent !== (k === 0 ? root : hinges[k - 1]) ||
      (joint.type !== "revolute" && joint.type !== "continuous") ||
      joint.coupling !== undefined ||
      joint.interlock !== undefined
    )
      return refuseKernel(
        "hinge",
        `hinges[${k}]`,
        bone === undefined ? 0 : 1,
        "Name a revolute or continuous hinge with no coupling or interlock, the first riding the root and each other the hinge ahead of it.",
      );
    joints.push(joint);
  }

  const reader: IAutoMovieArticulatedRigReader<Link> =
    prepareArticulatedRig(rig);
  const indices: ReadonlyMap<Link, number> = new Map(
    reader.bones.map((link, index): [Link, number] => [link, index]),
  );
  const rest: readonly (IAutoMovieTransform | undefined)[] = reader
    .demand(hinges)
    .read();
  const frames: IAutoMovieTransform[] = hinges.map(
    (link): IAutoMovieTransform => rest[indices.get(link)!]!,
  );
  const side: IAutoMovieVector3 = AutoMovieEngineVector3.normalize({
    x: wave.plane.x,
    y: wave.plane.y,
    z: 0,
  });
  const normal: IAutoMovieVector3 = { x: -side.y, y: side.x, z: 0 };
  const first: IAutoMovieVector3 = frames[0]!.translation;
  const head: IAutoMovieVector3 = {
    x: first.x,
    y: first.y,
    z: first.z + wave.links[0]!,
  };
  const turns: IAutoMovieEngineMotionChainWave.ITurn[] =
    prepared.value.turns();
  const signs: number[] = [];
  const travels: IAutoMovieEngineMotionChainWave.ITurn[] = [];
  let station: number = first.z;
  for (const [k, frame] of frames.entries()) {
    const at: IAutoMovieVector3 = frame.translation;
    const offset: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(at, first);
    const lateral: number = Math.abs(AutoMovieEngineVector3.dot(offset, side));
    if (lateral > FILM_REFINEMENT)
      return refuseKernel(
        "hinge",
        `hinges[${k}]`,
        lateral,
        "Hang every hinge on the root's -Z line through the first, off it only along the wave's normal.",
        { minimum: 0, maximum: FILM_REFINEMENT, unit: "m" },
      );
    if (k > 0) {
      station -= wave.links[k]!;
      if (Math.abs(at.z - station) > FILM_REFINEMENT)
        return refuseKernel(
          "links",
          `wave.links[${k}]`,
          frames[k - 1]!.translation.z - at.z,
          "Give the wave the rig's own link lengths at rest: the measured gap behind the hinge ahead.",
        );
    }
    const joint: IAutoMovieJointRevolute | IAutoMovieJointContinuous =
      joints[k]!;
    const axis: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
      frame.rotation,
      AutoMovieEngineVector3.normalize(joint.axis),
    );
    const alignment: number = AutoMovieEngineVector3.dot(axis, normal);
    const error: number =
      (Math.atan2(
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.cross(axis, normal),
        ),
        Math.abs(alignment),
      ) *
        180) /
      Math.PI;
    if (error > FILM_REFINEMENT_ANGLE)
      return refuseKernel(
        "hinge",
        `hinges[${k}].axis`,
        error,
        "Turn the hinge about the wave's normal, +Z × plane.",
        { minimum: 0, maximum: FILM_REFINEMENT_ANGLE, unit: "deg" },
      );
    const sign: number = alignment < 0 ? -1 : 1;
    const turn: IAutoMovieEngineMotionChainWave.ITurn = turns[k]!;
    const travel: IAutoMovieEngineMotionChainWave.ITurn =
      sign > 0
        ? { minimum: turn.minimum, maximum: turn.maximum }
        : { minimum: -turn.maximum, maximum: -turn.minimum };
    if (
      joint.type === "revolute" &&
      (travel.minimum < joint.limit.min || travel.maximum > joint.limit.max)
    )
      return refuseKernel(
        "hinge",
        `hinges[${k}]`,
        travel.maximum > joint.limit.max ? travel.maximum : travel.minimum,
        "Lower the wave's winding or amplitude until it turns each hinge within its range, or widen the hinge's range.",
        { minimum: joint.limit.min, maximum: joint.limit.max, unit: "deg" },
      );
    signs.push(sign);
    travels.push(travel);
  }

  const wavePrepared: IAutoMovieEngineMotionChainWave.IPrepared =
    prepared.value;
  return {
    success: true,
    value: {
      wave: wavePrepared,
      travels,
      at: (t: number): IAutoMovieEngineMotionChainHinges.IPose<Link> => {
        const links: IAutoMovieRigidTransform[] = wavePrepared.at(t);
        const headings: number[] = links.map(
          ({ rotation }): number =>
            (2 *
              Math.atan2(
                rotation.x * normal.x + rotation.y * normal.y,
                rotation.w,
              ) *
              180) /
            Math.PI,
        );
        const travelsAt: Partial<Record<Link, number>> = {};
        for (const [k, link] of hinges.entries())
          travelsAt[link] =
            signs[k]! * shortestDegrees(headings[k + 1]! - headings[k]!);
        const lead: IAutoMovieRigidTransform = links[0]!;
        const back: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          lead.rotation,
          head,
        );
        return {
          root: {
            position: {
              x: head.x + lead.position.x - back.x,
              y: head.y + lead.position.y - back.y,
              z: head.z + lead.position.z - back.z,
            },
            rotation: { ...lead.rotation },
          },
          travels: travelsAt,
        };
      },
    },
  };
}
