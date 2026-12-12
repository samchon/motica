import {
  AutoMovieEngineKinematics,
  AutoMovieEngineWind,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieArticulatedRigReader,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
  IAutoMovieMotionProp,
  IAutoMovieRigidTransform,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieMotionProp } from "../../entity/AutoMovieMotionProp";
import type { IResult } from "./prepareVegetationPose-operations/IResult";
import type { IScene } from "./prepareVegetationPose-operations/IScene";
import type { ISelectedHinge } from "./prepareVegetationPose-operations/ISelectedHinge";
import type { ITravel } from "./prepareVegetationPose-operations/ITravel";
import type { IWorldHinge } from "./prepareVegetationPose-operations/IWorldHinge";
import { prepareWorldHinge } from "./prepareVegetationPose-operations/prepareWorldHinge";
import { describePropMotionFinding } from "./prop-motion/describePropMotionFinding";
import { holdEntityPlan } from "../nonhuman-transport/holdEntityPlan";
import type { IPropMotionFinding } from "./prop-motion/IPropMotionFinding";
import { refusePropMotion } from "./prop-motion/refusePropMotion";

/** Prepare the placed hinges, bind their wind responses and hold their ends. */
export function prepareVegetationPose<Link extends string>(
  scene: IScene<Link>,
  branches: readonly [AutoMovieMotionProp.IVegetationHinge<Link>],
): IResult<Link>;

export function prepareVegetationPose<Link extends string>(
  scene: IScene<Link>,
  branches: AutoMovieMotionProp.IVegetationSiblingPose<Link>["branches"],
): IResult<Link, "duplicate" | "non-sibling">;

export function prepareVegetationPose<Link extends string>(
  scene: IScene<Link>,
  branches: readonly AutoMovieMotionProp.IVegetationHinge<Link>[],
): IResult<Link, "duplicate" | "non-sibling"> {
  const { entity, placement, start, end, wind } = scene;
  const act: string = branches.length > 1 ? "vegetationSiblingPose" : "vegetationPose";
  function refuse(
    cause: "clock" | "duplicate" | "hinge" | "non-sibling",
    finding: IPropMotionFinding,
    point: IAutoMovieVector3 = placement.position,
  ): IResult<Link, "duplicate" | "non-sibling"> {
    return refusePropMotion(entity.id, act, holdEntityPlan(entity, placement, start), cause, finding, { filmTime: start, point });
  }
  if (end <= start)
    return refuse("clock", {
      axis: "end",
      value: end,
      feasible: null,
      fix: "End the bend after it starts.",
    });

  const siblings: boolean = branches.length > 1;
  const bones: ReadonlyMap<Link, IAutoMovieArticulatedRig.IBone<Link>> = new Map(
    entity.rig.bones.map((bone) => [bone.bone, bone]),
  );
  const selected: Set<Link> = new Set();
  const hinges: ISelectedHinge<Link>[] = [];
  let parent: Link | undefined;
  for (const [index, branch] of branches.entries()) {
    const link: Link = branch.link;
    const path: string = siblings ? `branches[${index}].` : "";
    if (selected.has(link))
      return refuse("duplicate", {
        axis: `${path}link`,
        value: index,
        feasible: null,
        fix: "Author one beam per branch hinge.",
      });
    const bone: IAutoMovieArticulatedRig.IBone<Link> | undefined =
      bones.get(link);
    const joint: IAutoMovieArticulatedRig.IBone<Link>["joint"] | undefined =
      bone?.joint;
    if (
      bone === undefined ||
      bone.parent === null ||
      joint === undefined ||
      (joint.type !== "continuous" &&
        (joint.type !== "revolute" ||
          joint.limit.min > -90 ||
          joint.limit.max < 90)) ||
      joint.coupling !== undefined ||
      joint.interlock !== undefined
    )
      return refuse("hinge", {
        axis: `${path}link`,
        value: bone === undefined ? 0 : 1,
        feasible: null,
        fix: "Use a non-root hinge with no coupling or interlock. Use a continuous hinge or limits that cover -90 to +90 degrees.",
      });
    if (parent !== undefined && bone.parent !== parent)
      return refuse("non-sibling", {
        axis: `${path}link`,
        value: index,
        feasible: null,
        fix: "Place the branch hinges under the same fixed parent.",
      });
    parent = bone.parent;
    selected.add(link);
    hinges.push({ link, branch: branch.branch, axis: joint.axis, path });
  }
  if (
    entity.rig.bones.some(
      (bone): boolean => bone.joint.type !== "fixed" && !selected.has(bone.bone),
    )
  )
    return refuse("hinge", {
      axis: siblings ? "branches" : "link",
      value: 1,
      feasible: null,
      fix: "Fix every joint outside the authored branch hinges.",
    });

  const root: IAutoMovieRigidTransform = {
    position: { ...placement.position },
    rotation: { ...placement.rotation },
  };
  const rig: IAutoMovieArticulatedRigReader<Link> =
    AutoMovieEngineKinematics.prepareArticulatedRig(entity.rig);
  const indices: ReadonlyMap<Link, number> = new Map(
    rig.bones.map((link, index) => [link, index]),
  );
  const rest: readonly (IAutoMovieTransform | undefined)[] = rig
    .demand([...selected])
    .read(undefined, {
      translation: root.position,
      rotation: root.rotation,
      scale: { x: 1, y: 1, z: 1 },
    });
  const world: IWorldHinge<Link>[] = [];
  const errors: IAutoMovieMotionProp.IError<AutoMovieEngineWind.RefusalKind | "hinge">[] = [];
  const mean: IAutoMovieVector3 = wind.mean;
  for (const hinge of hinges) {
    const frame: IAutoMovieTransform = rest[indices.get(hinge.link)!]!;
    const placed: ReturnType<typeof prepareWorldHinge<Link>> = prepareWorldHinge(
      hinge,
      frame,
      mean,
    );
    if (!placed.success)
      errors.push(...placed.errors.map((error) => ({
        ...error, performer: entity.id, act,
        location: { ...error.location, subject: entity.id, filmTime: start },
      })));
    else world.push(placed.value);
  }

  const field: ReturnType<typeof AutoMovieEngineWind.prepare> =
    AutoMovieEngineWind.prepare(wind);
  if (!field.success)
    errors.push(...field.errors.map((error) =>
      describePropMotionFinding(entity.id, act, error.cause, error, { filmTime: start, point: root.position })));
  if (field.value === null) {
    const value = holdEntityPlan(entity, placement, start);
    return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
  }
  const travels: ITravel<Link>[] = [];
  for (const { link, branch, projection, path } of world) {
    const bend: ReturnType<typeof AutoMovieEngineWind.sway> =
      AutoMovieEngineWind.sway(branch, field.value);
    if (!bend.success) {
      for (const error of bend.errors) {
        const axis: string = path + error.axis;
        errors.push(describePropMotionFinding(entity.id, act, error.cause,
          { ...error, axis, path: `$input.${axis}` }, { filmTime: start, point: branch.base }));
      }
    }
    const sway = bend.value;
    if (sway === null) continue;
    travels.push({
      link,
      angle: (t: number): number => {
        // Match the beam's tip tangent after projecting it into the hinge's
        // plane: its along-branch component is cos(turn), and the component
        // along the permitted bend is sin(turn) scaled by the axis alignment.
        const turn: number = sway(t).angle(1) * Math.PI / 180;
        return Math.atan2(projection * Math.sin(turn), Math.cos(turn)) * 180 / Math.PI;
      },
    });
  }
  function anglesAt(t: number): Partial<Record<Link, number>> {
    return Object.fromEntries(
      travels.map(({ link, angle }): [Link, number] => [link, angle(t)]),
    ) as Partial<Record<Link, number>>;
  }
  const opening: Partial<Record<Link, number>> = anglesAt(start);
  const closing: Partial<Record<Link, number>> = anglesAt(end);
  const value: IAutoMovieMotionEntityPlan<Link> = {
    entity,
    start,
    end,
    cycles: [],
    instants: [],
    pose: (t: number): IAutoMovieMotionPose<Link> => ({
      root: {
        position: { ...root.position },
        rotation: { ...root.rotation },
      },
      links: {},
      travels:
        t <= start ? { ...opening } : t >= end ? { ...closing } : anglesAt(t),
    }),
    rate: (): null => null,
  };
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
