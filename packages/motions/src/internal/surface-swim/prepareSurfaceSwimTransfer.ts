import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanAquatic,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSwim,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { mapPreparedHumanPlan } from "../action-preparation/mapPreparedHumanPlan";
import { prepareScalarProgress } from "../phase-clock/prepareScalarProgress";
import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import { turnHumanPosture } from "../body-kinematics/turnHumanPosture";
import { exerciseKeyShown } from "../exercise-keys/exerciseKeyShown";
import {
  prepareMixHumanPostureShapeFrom,
} from "../pose-shape-blend/prepareMixHumanPostureShapeFrom";
import { prepareHumanTrunkRegion } from "../trunk-pose/prepareHumanTrunkRegion";
import type { ISurfaceSwimTransfer } from "./surface-swim-transfer/ISurfaceSwimTransfer";
import { SURFACE_SWIM_CHANGE } from "./surface-swim-transfer/SURFACE_SWIM_CHANGE";
import { SURFACE_SWIM_PITCH } from "./surface-swim-transfer/SURFACE_SWIM_PITCH";

/**
 * Settle a change of stroke in the water around the displayed hips.
 */
export function prepareSurfaceSwimTransfer(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSwim.IParams>,
  tempo: number,
): ISurfaceSwimTransfer {
  const { body, entry: state, params } = context;
  const previous = state.from;
  const priorSwim: boolean = previous?.family === "swim";
  const submerge =
    previous?.family === "aquatic" &&
    (previous.params as IAutoMovieMotionHumanAquatic.IParams).kind ===
      "distress"
      ? previous.motion.events.find(({ name }) => name === "submerge")
      : undefined;
  const mode: IAutoMovieMotionHumanSwim.Kind | "distress" | undefined =
    previous?.family === "swim"
      ? (previous.params as IAutoMovieMotionHumanSwim.IParams).kind
      : previous !== undefined &&
          submerge !== undefined &&
          previous.share * previous.motion.end < submerge.time
        ? "distress"
        : undefined;
  const { rotation: _turn, ...inherited } = state.posture;
  const rest: IAutoMovieVector3 = body.rest[AutoMovieEngineBoneIndex.hips]!;
  const displayed = state.pose.root;
  const hips: IAutoMovieVector3 =
    (!priorSwim && mode === undefined) || displayed === null
      ? inherited.root
      : AutoMovieEngineVector3.add(
          displayed.translation,
          AutoMovieEngineQuaternion.rotateVector(displayed.rotation, rest),
        );
  // At a horizontal pitch, axial roll changes the displayed Euler yaw.
  // Recover the stroke heading from the swimmer's longitudinal axis.
  const pitch = mode === undefined ? 0 : SURFACE_SWIM_PITCH[mode];
  const axis: IAutoMovieVector3 | undefined =
    displayed !== null && Math.abs(pitch) === 90
      ? AutoMovieEngineQuaternion.rotateVector(displayed.rotation, {
          x: 0,
          y: Math.sign(pitch),
          z: 0,
        })
      : undefined;
  const entry: IAutoMovieMotionHumanPosture = {
    ...inherited,
    yaw:
      axis === undefined
        ? inherited.yaw
        : Math.atan2(axis.x, axis.z) / AutoMovieEngineQuaternion.DEG2RAD,
    pitch: 0,
    roll: 0,
    root: { ...inherited.root, x: hips.x, z: hips.z },
  };
  if (mode === undefined || mode === params.kind)
    return { entry, connect: (plan) => plan };

  const start: IAutoMovieMotionHumanPosture = {
    ...state.posture,
    limbs: {},
    joints: exerciseKeyShown(state.pose).joints,
  };
  const mix: ReturnType<typeof prepareMixHumanPostureShapeFrom> =
    prepareMixHumanPostureShapeFrom(start);
  const begin = displayed?.rotation ?? turnHumanPosture(start).rotation;
  const yaw: number = start.yaw;
  const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
    humanPostureHeading({ yaw, pitch: 0, roll: 0 }),
  );
  const mouth: ReturnType<typeof prepareHumanTrunkRegion> =
    prepareHumanTrunkRegion({ body, region: "mouth" });
  const level: number = mouth(start).point.y;
  const reversing: boolean = SURFACE_SWIM_PITCH[mode] * SURFACE_SWIM_PITCH[params.kind] < 0;
  const turn = AutoMovieEngineQuaternion.prepareAxisAngle({ x: 0, y: 1, z: 0 });
  // Opposite horizontal headings turn on the surface and roll into the next stroke.
  const along: IAutoMovieQuaternion = reversing
    ? AutoMovieEngineQuaternion.multiply(turn(180), begin)
    : begin;

  return {
    entry,
    connect(plan) {
      const settle: number = SURFACE_SWIM_CHANGE * Math.min(plan.end, tempo);
      const progress: (t: number) => number =
        prepareScalarProgress({ from: 0, to: settle });
      function prepareTransfer(
        read: IAutoMovieMotionHumanActionPlan.Read,
      ): IAutoMovieMotionHumanActionPlan.Read {
        return (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
          const target: IAutoMovieMotionHumanPosture = read(
            t,
            projection,
            evaluation,
          );
          if (t >= settle) return target;
          const u: number = progress(t);
          const blended: ReturnType<typeof mix> = mix(target, u);
          const pointed = turnHumanPosture(target);
          const facing: IAutoMovieQuaternion =
            AutoMovieEngineQuaternion.prepareSlerp(along, pointed.rotation)(u);
          const aimed: IAutoMovieQuaternion = reversing
            ? AutoMovieEngineQuaternion.multiply(turn(-180 * (1 - u)), facing)
            : facing;
          const targetHips: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            pointed.position,
            AutoMovieEngineQuaternion.rotateVector(pointed.rotation, rest),
          );
          const hinge: IAutoMovieVector3 = AutoMovieEngineVector3.add(
            hips,
            AutoMovieEngineVector3.scale(
              AutoMovieEngineVector3.subtract(targetHips, hips),
              u,
            ),
          );
          const root: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
            hinge,
            AutoMovieEngineQuaternion.rotateVector(aimed, rest),
          );
          const rotation: IAutoMovieQuaternion =
            AutoMovieEngineQuaternion.multiply(aimed, inverse);
          const projected: IAutoMovieMotionHumanPosture = {
            ...blended,
            root,
            yaw,
            pitch: 0,
            roll: 0,
            rotation: { about: root, turn: rotation },
          };
          if (t <= 0) return projected;
          // Carry the actual breathing line through the turn to the new stroke.
          const height: number = level + (mouth(target).point.y - level) * u;
          const lifted: IAutoMovieVector3 = {
            ...root,
            y: root.y + height - mouth(projected).point.y,
          };
          return {
            ...projected,
            root: lifted,
            rotation: { about: lifted, turn: rotation },
          };
        };
      }
      function wrap(
        source: IAutoMovieMotionHumanActionPlan,
      ): IAutoMovieMotionHumanActionPlan {
        const { prepare, preparePosture, ...rest } = source;
        return {
          ...rest,
          posture: prepareTransfer(source.posture),
          ...(preparePosture === undefined
            ? {}
            : {
                preparePosture: (channels) =>
                  prepareTransfer(preparePosture.call(source, channels)),
              }),
          ...(prepare === undefined
            ? {}
            : { prepare: (): ReturnType<typeof mapPreparedHumanPlan> => mapPreparedHumanPlan(source, wrap) }),
        };
      }
      return wrap(plan);
    },
  };
}
