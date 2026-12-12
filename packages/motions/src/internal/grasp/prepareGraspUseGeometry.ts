import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidRegion,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGraspUse,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import type { IGraspUseRequest } from "./IGraspUseRequest";
import type { IPreparedGraspUseGeometry } from "./IPreparedGraspUseGeometry";
import type { IWornGraspUseGeometry } from "./IWornGraspUseGeometry";
import { prepareWornGraspKey } from "../worn-prop/prepareWornGraspKey";
import { graspUseRegion } from "./graspUseRegion";
import { placeGraspUse } from "./placeGraspUse";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The tool line's rise above the level line when presented, degrees, by use.
 */
const GRASP_USE_RISE: Readonly<
  Record<IAutoMovieMotionHumanGraspUse.IUse["line"], number>
> = {
  forearm: 0,
  oblique: 45,
  square: 90,
  across: 0,
  along: 0,
  worn: 0,
};

/**
 * Read the use's contacts, lines, region and the turn that lays a hand's tool
 * onto the asked line. None of it depends on the candidate wrist, so one setup
 * serves every candidate grasp of a pickup.
 * Parameter props: The request, without a candidate wrist.
 * Parameter closure: The prop frame at closure, or the entry frame when absent.
 * Returns: The setup.
 * An `affordance` refusal on `use` when the prop lacks
 * the handle or the working point; a `parameter` refusal on `use` for an
 * `along` or `worn` line with no region of the performer's own.
 */
export function prepareGraspUseGeometry(
  props: IGraspUseRequest,
  closure?: IAutoMovieRigidTransform,
): IAutoMovieResult<IPreparedGraspUseGeometry | IWornGraspUseGeometry, IAutoMovieMotionError, null> {
  const context: (typeof props)["context"] = props.context;
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop);
  if (!bound.success) return bound;
  const held: IAutoMovieMotionHumanPropReader = bound.value;
  const world: IAutoMovieRigidTransform = closure ?? held.frame(context.offset);
  function contact(id: string): IAutoMovieAffordance | undefined {
    return (held.prop.affordances ?? []).find(
      (affordance: IAutoMovieAffordance): boolean => affordance.id === id,
    );
  }
  const handle: IAutoMovieAffordance | undefined = contact(props.handle);
  const tip: IAutoMovieAffordance | undefined = contact(props.use.tip);
  if (handle === undefined || tip === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "use",
      value: `${props.prop}.${props.use.tip}`,
      feasible: {
        kind: "alternatives",
        values: (held.prop.affordances ?? []).map(
          (affordance: IAutoMovieAffordance): string => affordance.id,
        ),
      },
      reason: `${props.prop} declares no ${props.use.tip}, the working point its use names`,
      fix: "name one of the prop's contacts as the tip, or pick the prop up without a use",
    }, context.offset);

  const at: AutoMovieHumanoidRegion | undefined = graspUseRegion(props.use.at);
  if (props.use.line === "worn" && at !== undefined && context.body.surfaces.regions[at] !== undefined) {
    const key: ReturnType<typeof prepareWornGraspKey> = prepareWornGraspKey({
      context,
      held,
      world,
      at,
      side: props.side,
      ...(props.use.round === undefined ? {} : { round: props.use.round }),
      ...(props.clear === undefined ? {} : { clear: props.clear }),
    });
    if (!key.success) return key;
    return { ...key, value: { type: "worn", key: key.value } };
  }

  // The tool's line as it lies now, and the line asked: forward of the
  // body, risen by the use's angle.
  const lying: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineQuaternion.rotateVector(
      world.rotation,
      AutoMovieEngineVector3.subtract(
        tip.frame.translation,
        handle.frame.translation,
      ),
    ),
  );
  const yaw: number = (context.entry.posture.yaw * Math.PI) / 180;
  const rise: number = (GRASP_USE_RISE[props.use.line] * Math.PI) / 180;
  const forward: IAutoMovieVector3 = {
    x: Math.sin(yaw),
    y: 0,
    z: Math.cos(yaw),
  };

  // Ahead of the body the tool's line runs away from it. At the mouth or
  // a region it runs back into the body, from the hand before it to the
  // working point there: a line that ran forward would put the handle
  // inside the head.
  const level: number = at === undefined ? 1 : -1;

  // At the mouth or a region, the tool's working point goes there and
  // the wrist follows from the hand's rotation: the point is rigid in the
  // hand, at the offset it has in the candidate grasp.
  // The entry places only what is read: the arm for the presenting place
  // (`HumanGraspUse.place`) and the region's bone.
  const region:
    | IAutoMovieMotionHumanBody["surfaces"]["regions"]["mouth"]
    | undefined =
    at === undefined ? undefined : context.body.surfaces.regions[at];
  const bones: IAutoMovieResolvedBones = preparePoseBones(context.body, [
    `${props.side}UpperArm`,
    `${props.side}LowerArm`,
    `${props.side}Hand`,
    ...(region === undefined ? [] : [region.bone]),
  ])(context.entry.pose);
  const bearer: IAutoMovieResolvedBone | undefined =
    region === undefined
      ? undefined
      : bones[AutoMovieEngineBoneIndex[region.bone]];
  const placed: IOfPlaced | undefined =
    region !== undefined && bearer !== undefined
      ? AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePlace(
          region,
        )(bearer)
      : undefined;
  const site: IAutoMovieVector3 | undefined = placed?.point;
  if (
    (props.use.line === "along" || props.use.line === "worn") &&
    placed === undefined
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "use",
      value: props.use.line,
      feasible: {
        kind: "alternatives",
        values: ["forearm", "oblique", "square", "across"],
      },
      reason:
        "a tool laid along a surface needs a surface of the performer's own body to lie on, and this use is ahead of the body",
      fix: "name the mouth or a region as the use's place, or another line",
    }, context.offset);

  // What is laid and onto what: the tool's line onto the asked line,
  // turned about it; laid along a surface, the working point's own face
  // onto the surface, turned about its normal. A line across the body
  // runs level toward the other hand: the body's left from the right
  // hand, its right from the left.
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.normalize(
    AutoMovieEngineQuaternion.rotateVector(
      world.rotation,
      AutoMovieEngineQuaternion.rotateVector(tip.frame.rotation, {
        x: 0,
        y: 1,
        z: 0,
      }),
    ),
  );
  const from: IAutoMovieVector3 = props.use.line === "along" ? face : lying;
  const asked: IAutoMovieVector3 =
    props.use.line === "along"
      ? AutoMovieEngineVector3.scale(
          AutoMovieEngineVector3.normalize(placed!.normal),
          -1,
        )
      : props.use.line === "across"
        ? {
            x: (props.side === "right" ? 1 : -1) * Math.cos(yaw),
            y: 0,
            z: (props.side === "right" ? -1 : 1) * Math.sin(yaw),
          }
        : {
            x: level * forward.x * Math.cos(rise),
            y: Math.sin(rise),
            z: level * forward.z * Math.cos(rise),
          };

  // The shortest turn from one to the other; directions that oppose each
  // other turn about the body's left, which keeps the turn in the plane
  // the body faces.
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.cross(from, asked);
  const axis: IAutoMovieVector3 =
    AutoMovieEngineVector3.length(across) > 1e-9
      ? AutoMovieEngineVector3.normalize(across)
      : { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) };
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.prepareAxisAngle(
    axis,
  )(
    (Math.acos(
      Math.max(-1, Math.min(1, AutoMovieEngineVector3.dot(from, asked))),
    ) *
      180) /
      Math.PI,
  );
  // Ahead of the body the tool's grip goes to the place a law presents it
  // at (`place`), the grip socket there and the wrist following.
  const ahead: IAutoMovieVector3 = placeGraspUse(
    bones,
    props.side,
    context.entry.posture.yaw,
  );
  const socket: IAutoMovieVector3 = humanHandPrepareOffset(
    context.body,
    props.side,
    "grip",
  )().point;

  const value: IPreparedGraspUseGeometry = {
    type: "presented",
    context,
    held,
    world,
    tip,
    site,
    turn,
    ahead,
    socket,
    roll: AutoMovieEngineQuaternion.prepareAxisAngle(asked),
  };
  return { success: true, value };
}

/**
 * The record of `IOfPlaced`'s site.
 */
type IOfPlaced = { point: IAutoMovieVector3; normal: IAutoMovieVector3 };
