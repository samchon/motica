import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineKinematics,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieHumanoidSurfaces,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPerformerReader,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanFrame } from "../../../authoring/AutoMovieMotionHumanFrame";
import { prepareHumanPart } from "../../action-preparation/prepareHumanPart";
import { readHumanBodySurfaceFrame } from "../../reference-frames/readHumanBodySurfaceFrame";
import type { INearestPatch } from "./human-hand-contact-verification/INearestPatch";
import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";

/** Bind a contact check to its displayed hand and target readers. */
export function prepareHumanHandContactVerification(
  context: IAutoMovieMotionHumanActionContext,
  { side, surface, goal, time, instant, tolerance, name, act, axis, fix }: IAutoMovieMotionHumanFrame.IHandContact,
): IAutoMovieMotionHumanPreparedPart {
  const label: "Left" | "Right" = side === "left" ? "Left" : "Right";
  const surfaceFrame: IAutoMovieHumanoidSurfaces.IFrame =
    surface === "palm" || surface === "fist"
      ? context.body.surfaces.sockets[`${surface}${label}`]
      : readHumanBodySurfaceFrame(context.body, `${surface}${label}`);
  const pointOn: ReturnType<
    typeof AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint
  > = AutoMovieEngineKinematics.prepareResolveAutoMovieHumanoidSurfacePoint(
    surfaceFrame,
  );
  const bone: number = AutoMovieEngineBoneIndex[surfaceFrame.bone];
  const target: IAutoMovieMotionFrameTarget = goal.target;
  const nearest: INearestPatch | undefined =
    target.type === "surfacePatch" && target.placement.type === "nearest"
      ? { ...target, placement: target.placement }
      : undefined;
  const shoulder: AutoMovieHumanoidBone = `${side}UpperArm`;
  const requested: readonly AutoMovieHumanoidBone[] =
    nearest === undefined ? [surfaceFrame.bone] : [surfaceFrame.bone, shoulder];
  const film: number = context.offset + time;
  const verifyDisplayed: NonNullable<
    IAutoMovieMotionHumanPreparedPosture["verifyDisplayed"]
  > = (
    prepareBones: IAutoMovieMotionHumanPerformerReader["prepareBones"],
    { start, end }: IAutoMovieMotionHumanActionPlan.IDisplayedInterval,
  ): readonly IAutoMovieMotionError[] | undefined => {
    // A cut on the cue plays the contact. An earlier cut abandons it.
    if (film < start || film > end) return;
    const shown: IAutoMovieResolvedBones = prepareBones(requested)(film);
    const actual: IAutoMovieVector3 = pointOn(shown[bone]!);
    const placed: IAutoMovieMotionFrameTarget =
      nearest === undefined
        ? target
        : {
            ...nearest,
            placement: {
              ...nearest.placement,
              toward: {
                type: "world",
                transform: AutoMovieEngineRigidTransform.bone(
                  shown[AutoMovieEngineBoneIndex[shoulder]]!,
                ),
              },
            },
          };
    const placedFrame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
      context,
      { target: placed },
    )(time);
    if (!placedFrame.success) return [...(placedFrame.warnings ?? []), ...placedFrame.errors];
    const frame: IAutoMovieRigidTransform = placedFrame.value;
    const expected: IAutoMovieVector3 =
      goal.offset === undefined
        ? frame.position
        : AutoMovieEngineRigidTransform.preparePoint(frame)(
            goal.offset.position,
          );
    const miss: number = AutoMovieEngineVector3.distance(actual, expected);
    if (miss > tolerance)
      return [...(placedFrame.warnings ?? []), toHumanMotionError({
        kind: "reach",
        performer: context.subject,
        act,
        axis,
        value: miss,
        feasible: {
          kind: "range",
          minimum: 0,
          maximum: tolerance,
          unit: "m",
        },
        reason: `the displayed ${side} hand missed the moving target by ${(miss * 1000).toFixed(1)} mm at ${instant} (${film.toFixed(3)} s)`,
        fix,
      }, film, actual)];
    return placedFrame.warnings;
  };
  return prepareHumanPart({
    tracks: [
      {
        type: "posture",
        name,
        slot: 0,
        over: true,
        channels: [],
        driven: [],
        // An empty playback span carries only the settled verification hook.
        start: time,
        end: time,
        read: (): IAutoMovieMotionHumanPosture => context.entry.posture,
        verifyDisplayed,
      },
    ],
  });
}
