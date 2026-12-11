import type { IAutoMovieMotionFrameSample, IAutoMovieMotionHumanPreparedInput } from "@automovie/interface";
import { AutoMovieArchetypeBar } from "@automovie/archetypes";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanProp,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import {
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanEvaluator,
  AutoMovieMotionHumanFrame,
  AutoMovieMotionHumanObject,
  AutoMovieMotionHumanPosture,
} from "../../../../index";

import { motionActionContext } from "../motionActionContext";
import { requireMotionValue } from "../requireMotionValue";
import { requireArchetypeFixture } from "../../requireArchetypeFixture";

/** A translated carrier and material sites for isolated riding actions. */
export namespace vehicleRiderFixture {
  /** The fixture is already in motion when the action enters. */
  export const OFFSET: number = 2;

  /** The carrier's speed in the direction of travel, m/s. */
  export const SPEED: number = 0.08;

  /** A live seat, both foot sites, and left and right grips. */
  export interface IFixture {
    /** The human's posture at the initial material contacts. */
    posture: IAutoMovieMotionHumanPosture;

    /** The carrier site beneath the seated pelvis. */
    seat: IAutoMovieMotionFrameTargetSite;

    /** The sites under the left and right soles at entry. */
    feet: { left: IAutoMovieMotionFrameTargetSite; right: IAutoMovieMotionFrameTargetSite };

    /** The hand sites on the carrier at entry. */
    grips: { left: IAutoMovieMotionFrameTargetSite; right: IAutoMovieMotionFrameTargetSite };

    /** The moving prop that owns the contact sites. */
    props: readonly IAutoMovieMotionHumanProp[];
  }

  /** Enter either on a deck or on a seat, with the materials at entry contacts. */
  export function create(body: IAutoMovieMotionHumanBody, seated: boolean): IFixture {
    const standing = motionActionContext(body, {});
    const sockets = body.surfaces.sockets;
    const clearance: number = body.measure.shank - sockets.soleLeft.point.y + sockets.seat.point.y;
    const seatEdge: IAutoMovieVector3 = {
      x: 0,
      y: clearance,
      z: (standing.entry.feet.left.ankle.z + standing.entry.feet.right.ankle.z - body.measure.thigh) / 2,
    };
    const seating = seated
      ? requireMotionValue(
          AutoMovieMotionHumanBase.prepareSeating(
            standing,
            { seat: { at: seatEdge, yaw: 0, depth: 0.22 } },
            { contact: 3.2, seated: 5.7, end: 6.7 },
          ),
        )
      : undefined;
    const posture: IAutoMovieMotionHumanPosture =
      seating?.read(seating.times.seated) ?? standing.entry.posture;
    const display = AutoMovieMotionHumanPosture.prepareDisplay(body);
    const bones = body.poseResolution.resolveMap(display(posture));
    const rotation = AutoMovieEngineQuaternion.identity();
    const normal: IAutoMovieVector3 = { x: 0, y: 1, z: 0 };
    function point(socket: typeof sockets.soleLeft): IAutoMovieVector3 {
      return AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(socket)(
        bones[AutoMovieEngineBoneIndex[socket.bone]]!,
      );
    }

    const deck: IAutoMovieMotionHumanProp = {
      subject: "carrier",
      frame: { position: { x: 0, y: 0, z: 0 }, rotation },
      motion: (film: number): IAutoMovieRigidTransform => ({
        position: { x: 0, y: 0, z: SPEED * (film - OFFSET) },
        rotation,
      }),
      points: {
        seat: { point: point(sockets.seat), normal },
        left: { point: point(sockets.soleLeft), normal },
        right: { point: point(sockets.soleRight), normal },
        leftPedal: { point: point(sockets.ballLeft), normal },
        rightPedal: { point: point(sockets.ballRight), normal },
      },
    };
    const rail = requireArchetypeFixture(AutoMovieArchetypeBar.create({ kind: "rail" }, 1));
    const bar: IAutoMovieVector3 = rail.affordance("bar").frame.translation;
    function grip(side: AutoMovieHumanSide): IAutoMovieMotionHumanProp {
      const shoulder: IAutoMovieVector3 =
        bones[AutoMovieEngineBoneIndex[`${side}UpperArm`]]!.worldPosition;
      const centre: IAutoMovieVector3 = AutoMovieEngineVector3.add(shoulder, {
        x: 0,
        y: -0.22,
        z: 0.31,
      });
      const at: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
        centre,
        bar,
      );
      const prop = AutoMovieMotionHumanObject.prop(side, rail, { at, yaw: 0 });
      return {
        ...prop,
        motion: (film: number): IAutoMovieRigidTransform => ({
          ...prop.frame,
          position: {
            ...prop.frame.position,
            z: prop.frame.position.z + SPEED * (film - OFFSET),
          },
        }),
      };
    }

    return {
      posture,
      seat: site("carrier", "seat"),
      feet: { left: site("carrier", "left"), right: site("carrier", "right") },
      grips: { left: site("left", "bar"), right: site("right", "bar") },
      props: [deck, grip("left"), grip("right")],
    };
  }

  /** A material site on a fixture prop. */
  export function site(entity: string, id: string): IAutoMovieMotionFrameTargetSite {
    return { type: "site", entity, site: id };
  }

  /** Read a plan at action seconds with its declared live inputs. */
  export function prepareRead(
    context: IAutoMovieMotionHumanActionContext,
    plan: IAutoMovieMotionHumanPrepared,
  ): (t: number) => IAutoMovieMotionHumanPosture {
    const inputs: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>[] = plan.inputs.map(({ target, delay }: IAutoMovieMotionHumanPreparedInput): ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample> =>
      AutoMovieMotionHumanFrame.prepareSample(context, {
        target,
        ...(delay === undefined ? {} : { delay }),
      }),
    );
    const read = AutoMovieMotionHumanEvaluator.prepareRead(context.body, plan);
    return (t: number): IAutoMovieMotionHumanPosture =>
      read(
        t,
        inputs.map((input: ReturnType<typeof AutoMovieMotionHumanFrame.prepareSample>): IAutoMovieMotionFrameSample => requireMotionValue(input(t))),
        undefined,
        context.entry.posture,
      );
  }
}
