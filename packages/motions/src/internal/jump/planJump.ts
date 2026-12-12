import { AutoMovieEngineBoneIndex } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFoot,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanJump,
  IAutoMovieMotionHumanStandUpright,
  IAutoMovieMotionHumanVariation,
  IAutoMovieResolveCenterOfMass,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { humanFootHeading } from "../foot-support/humanFootHeading";
import { humanFootPitch } from "../foot-support/humanFootPitch";
import { prepareHumanFootPivotPlacement } from "../foot-support/prepareHumanFootPivotPlacement";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import type { IJumpCaptureCapture } from "./IJumpCaptureCapture";
import type { IJumpEndpointsEnds } from "./IJumpEndpointsEnds";
import type { IJumpLandingLanding } from "./IJumpLandingLanding";
import type { IJumpPushProps } from "./IJumpPushProps";
import type { IJumpStateState } from "./IJumpStateState";
import { JUMP_ABSORB } from "./JUMP_ABSORB";
import { JUMP_PUSH } from "./JUMP_PUSH";
import { JUMP_RISE } from "./JUMP_RISE";
import { JUMP_TAKEOFF_AHEAD } from "./JUMP_TAKEOFF_AHEAD";
import { JUMP_TAKEOFF_RISE } from "./JUMP_TAKEOFF_RISE";
import { JUMP_TUCK_AHEAD } from "./JUMP_TUCK_AHEAD";
import { JUMP_TUCK_HEIGHT } from "./JUMP_TUCK_HEIGHT";
import { jumpCapture } from "./jumpCapture";
import { jumpLandingHeading } from "./jumpLandingHeading";
import { jumpPathUnwrap } from "./jumpPathUnwrap";
import { jumpPhases } from "./jumpPhases";
import { jumpTakeoffSupportRefusal } from "./jumpTakeoffSupportRefusal";
import { prepareHumanFootOffset } from "./prepareHumanFootOffset";
import { prepareJumpAirborneKnee } from "./prepareJumpAirborneKnee";
import { prepareJumpEndpoints } from "./prepareJumpEndpoints";
import { prepareJumpLanding } from "./prepareJumpLanding";
import { prepareJumpTakeoff } from "./prepareJumpTakeoff";

/**
 * Plan a jump.
 * Parameter context: The action's context.
 * Parameter supportFoot: The optional planted foot named by a composing sport
 * law.
 * Returns: The plan or the support, apex, or landing finding that prevented it.
 */
export function planJump(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanJump.IParams>,
  supportFoot?: AutoMovieHumanSide,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError, null> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const m: IAutoMovieMotionHumanBody["measure"] = body.measure;
  const l: number = m.hipHeight;
  const entry: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanJump.IParams>["entry"] =
    context.entry;
  const root0: IAutoMovieVector3 = entry.posture.root;
  const v0: IAutoMovieVector3 = entry.velocity.linear;
  const to: IAutoMovieVector3 = {
    x: context.params.to.x,
    y: 0,
    z: context.params.to.z,
  };
  // The landing surface's height: the floor's, a box's top or a step's.
  const rise: number = context.params.to.y;
  const heading: number = jumpPathUnwrap(
    (Math.atan2(to.x - root0.x, to.z - root0.z) * 180) / Math.PI,
    entry.posture.yaw,
  );
  function frame(origin: IAutoMovieVector3): IAutoMovieMotionHumanFrame {
    return {
      origin: { ...origin, y: 0 },
      yaw: heading,
    };
  }
  if (!entry.feet.left.planted && !entry.feet.right.planted)
    return jumpTakeoffSupportRefusal(context);
  if (
    supportFoot !== undefined &&
    !(supportFoot === "left" ? entry.feet.left : entry.feet.right).planted
  )
    return refuseHumanMotion({
      kind: "base",
      axis: "takeoffFoot",
      value: supportFoot,
      reason: `the named ${supportFoot} take-off foot is not planted`,
      fix: "end the approach on that foot or select the planted foot",
      performer: context.subject,
    }, context.offset);
  // A symmetric double support must choose the same foot after a rigid move.
  const takeoff: AutoMovieHumanSide =
    supportFoot ??
    prepareJumpTakeoff(body, AutoMovieMotionHumanDominance.of(context).foot)(entry);
  const left: boolean = takeoff === "left";
  const reaching: AutoMovieHumanSide = left ? "right" : "left";
  const bearing: IAutoMovieMotionHumanEntryState["feet"]["left"] = left
    ? entry.feet.left
    : entry.feet.right;
  const support: IAutoMovieMotionHumanFoot.IPlacement = {
    ankle: bearing.ankle,
    rotation: bearing.rotation,
  };
  const supportHeading: number = humanFootHeading(support.rotation);
  const supportPitch: number = humanFootPitch(support.rotation);
  // A foot still in its heel rocker comes down about its heel first; the
  // push then rises about the toes' joint of the flat foot.
  const heel: IAutoMovieVector3 = prepareHumanFootPoint(
    body,
    takeoff,
    "heel",
  )()(support);
  const flat: IAutoMovieMotionHumanFoot.IPlacement =
    supportPitch > 0
      ? prepareHumanFootPivotPlacement(body, takeoff, {
          type: "socket",
          socket: "heel",
        })(heel, supportHeading, 0)
      : support;
  const ball: IAutoMovieVector3 = prepareHumanFootPoint(
    body,
    takeoff,
    "mtp",
  )()(flat);
  const upright: IAutoMovieMotionHumanStandUpright.IAlignment = body.upright;
  const model: IAutoMovieResolveCenterOfMass.IModel = body.massModel;
  // Take-off and touchdown roots. The take-off foot rises about its toes'
  // joint, which carries its ankle toward the toes, so the root leads the
  // ball only by the share of `JUMP_TAKEOFF_AHEAD` the jump's heading has along
  // the foot's own: a jump backward or sideways takes off with the root
  // over the ball, within the planted leg's reach.
  const along: number = Math.max(
    0,
    Math.cos(((heading - supportHeading) * Math.PI) / 180),
  );
  const rootT: IAutoMovieVector3 = prepareHumanFramePoint(
    frame(ball),
  )({
    x: 0,
    y: root0.y + JUMP_TAKEOFF_RISE * l,
    z: JUMP_TAKEOFF_AHEAD * l * along,
  });
  const headingResult: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    jumpLandingHeading(context.params, heading, context);
  if (!headingResult.success) return headingResult;
  const landingHeading: number = headingResult.value;
  const headingChange: number = landingHeading - heading;
  const landingAt: (back: number) => IJumpLandingLanding = prepareJumpLanding(
    body,
    to,
    landingHeading,
    rise,
    upright.lean,
    headingChange !== 0,
  );
  const landed: IJumpLandingLanding = landingAt(0);
  const landing: Record<
    AutoMovieHumanSide,
    IAutoMovieMotionHumanFoot.IPlacement
  > = landed.feet;
  const landingYaw: Record<AutoMovieHumanSide, number> = {
    left: humanFootHeading(landing.left.rotation),
    right: humanFootHeading(landing.right.rotation),
  };
  const landingContact: Record<AutoMovieHumanSide, IAutoMovieVector3> = {
    left: prepareHumanFootOffset(body, "left", "mtp")(),
    right: prepareHumanFootOffset(body, "right", "mtp")(),
  };
  const rootL: IAutoMovieVector3 = landed.touched;
  const rootS: IAutoMovieVector3 = landed.stood;

  // Body-frame placements at take-off and touchdown, for the flight.
  const tuck: IAutoMovieVector3 = {
    x:
      (left ? -1 : 1) *
      Math.abs(
        (left
          ? body.rest[AutoMovieEngineBoneIndex.rightFoot]!
          : body.rest[AutoMovieEngineBoneIndex.leftFoot]!
        ).x,
      ),
    y: JUMP_TUCK_HEIGHT * l,
    z: JUMP_TUCK_AHEAD * l,
  };
  const knee: IJumpPushProps["knee"] = prepareJumpAirborneKnee(body, heading);

  const landingKnee: IJumpPushProps["knee"] =
    headingChange === 0 ? knee : prepareJumpAirborneKnee(body, landingHeading);

  const endProps: Pick<
    IJumpPushProps,
    | "body"
    | "takeoff"
    | "reaching"
    | "supportPitch"
    | "supportHeading"
    | "ball"
    | "upright"
    | "heading"
    | "tuck"
    | "knee"
  > = {
    body,
    takeoff,
    reaching,
    supportPitch,
    supportHeading,
    ball,
    upright,
    heading,
    tuck,
    knee,
  };
  const endpoints: (rootL: IAutoMovieVector3) => IJumpEndpointsEnds =
    prepareJumpEndpoints(endProps, rootT, landing, landingHeading, landingKnee);
  const ends: IJumpEndpointsEnds = endpoints(rootL);
  const startState: IJumpStateState = ends.start;
  const endState: IJumpStateState = ends.end;

  const captured: IAutoMovieResult<IJumpCaptureCapture, IAutoMovieMotionError, null> = jumpCapture({
    body,
    model,
    context,
    l,
    rise,
    landingHeading,
    landing: landingAt,
    endpoints,
    startState,
    endState,
  });
  if (!captured.success)
    return {
      ...captured,
      errors: captured.errors.map((error: IAutoMovieMotionError): IAutoMovieMotionError => ({
        ...error,
        performer: context.subject,
        location: {
          ...error.location,
          subject: context.subject,
          filmTime: context.offset,
        },
      })),
    };
  const { comT, caught, caughtEnds, caughtCentre, vy, T, launch, land }: IJumpCaptureCapture =
    captured.value;
  // The jumper's own push, absorption and rise, each read at their skill.
  const [push, absorb, rose] = [JUMP_PUSH, JUMP_ABSORB, JUMP_RISE].map(
    (range: IAutoMovieMotionHumanVariation.IRange) =>
      AutoMovieMotionHumanVariation.quantity(context, { range }),
  ) as [
    IAutoMovieMotionHumanVariation.IQuantified,
    IAutoMovieMotionHumanVariation.IQuantified,
    IAutoMovieMotionHumanVariation.IQuantified,
  ];
  const planned: ReturnType<typeof jumpPhases> = jumpPhases({
    context,
    PUSH: push.value,
    ABSORB: absorb.value,
    RISE: rose.value,
    body,
    model,
    entry,
    root0,
    v0,
    takeoff,
    reaching,
    support,
    supportHeading,
    supportPitch,
    heel,
    ball,
    upright,
    heading,
    tuck,
    knee,
    rootT,
    landing,
    landingKnee,
    landingYaw,
    landingContact,
    landingHeading,
    headingChange,
    rise,
    rootS,
    comT,
    caught,
    caughtEnds,
    caughtCentre,
    vy,
    T,
    launch,
    land,
  });
  const warnings: readonly IAutoMovieMotionError[] | undefined =
    captured.warnings === undefined
      ? planned.warnings
      : [...captured.warnings, ...(planned.warnings ?? [])];
  if (!planned.success)
    return { ...planned, ...(warnings === undefined ? {} : { warnings }) };
  const plan: IAutoMovieMotionHumanActionPlan = planned.value;
  return {
    ...planned,
    ...(warnings === undefined ? {} : { warnings }),
    value: {
      ...plan,
      variations: [...(plan.variations ?? []), push.use, absorb.use, rose.use],
    },
  };
}
