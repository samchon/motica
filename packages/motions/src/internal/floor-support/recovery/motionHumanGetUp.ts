import { AutoMovieEngineQuaternion } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import type { IHumanPlan } from "../../action-preparation/IHumanPlan";
import { placeHumanActionResult } from "../../action-preparation/placeHumanActionResult";
import {
  humanPostureHeading,
} from "../../body-kinematics/humanPostureHeading";
import { standQuietKey } from "../../locomotion/standQuietKey";
import { FORWARD } from "../../reference-frames/FORWARD";
import { planSupport } from "../../support-contacts/planSupport";
import { readFloorEntryPosture } from "../readFloorEntryPosture";
import { GET_UP_POSES } from "./GET_UP_POSES";
import { getUpHalfKneelingPose } from "./getUpHalfKneelingPose";
import { BEARS } from "./motion-human-get-up/BEARS";
import type { Bearing } from "./motion-human-get-up/Bearing";
import type { FootTargets } from "./motion-human-get-up/FootTargets";
import { PUSH } from "./motion-human-get-up/PUSH";
import {
  prepareSymmetricFeet,
} from "./motion-human-get-up/prepareSymmetricFeet";
import { requireFloorRiseEntry } from "./requireFloorRiseEntry";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The base plan of a rise from the floor (`AutoMovieMotionHumanBase.getUp`):
 * the route's stances as stances of the support planner (`support`), each
 * resting on the parts its posture bears on (`BEARS`), keyed by its posture
 * (`getUpPoses.POSES`, the quiet stance for `stood`) and lasting from the
 * instant before it to its own.
 *
 * Each stance's key is solved by the whole-body fit nearest its posture with
 * those parts on the floor and the centre of mass over them; a new support is
 * placed before an old one lets go, the body is carried between keys about a
 * support both hold and rests on the floor by its colliders at every instant.
 * The first stance leaves from the posture the entry displays. A rise from the
 * back that rolls over to the front turns half about the vertical, so the
 * head stays where it lay; a rise through the squat sets the feet down at the
 * sitting key's centre with the quiet stance's separation; the leading foot
 * steps into the half kneel and the trailing foot steps up beside it.
 * Parameter context: The occurrence's context.
 * Parameter props: The phases, the start, the route and the leading foot.
 * Returns: The base plan, ending standing.
 * `base` on entry outside the supported floor stances, including a seat on a
 * prop; `parameter` on `route` for an empty route or one not ending standing;
 * and what the support planner refuses.
 */
export function motionHumanGetUp<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IGetUp<Instant>,
): IAutoMovieResult<IHumanPlan, IAutoMovieMotionError, IHumanPlan | null> {
  const entry = requireFloorRiseEntry(context);
  if (!entry.success) return entry;
  const kind = entry.value;
  const route: readonly IAutoMovieMotionHumanBase.IRiseStage<Instant>[] =
    props.route;
  if (route.at(-1)?.stage !== "stood")
    return refuseHumanMotion({
      kind: "parameter",
      axis: "route",
      value: route.at(-1)?.stage ?? "empty",
      feasible: null,
      reason: "a rise from the floor ends standing",
      fix: "end the route with the stood stance",
    }, context.offset, context.entry.posture.root);
  const entered: IAutoMovieMotionHumanPosture = readFloorEntryPosture(context);
  // On the back the chest faces up.
  const supine: boolean =
    kind === "lying" &&
    AutoMovieEngineQuaternion.rotateVector(
      humanPostureHeading(entered),
      FORWARD,
    ).y > 0;
  // The route's stages read once, where they enter.
  let prone: boolean = false;
  let squat: boolean = false;
  for (const s of route) {
    if (s.stage === "prone") prone = true;
    if (s.stage === "squat") squat = true;
  }
  const rolls: boolean = supine && prone;
  const lead: AutoMovieHumanSide = AutoMovieMotionHumanDominance.foot(
    context,
    props.lead,
  );
  const trail: AutoMovieHumanSide = lead === "right" ? "left" : "right";
  const stood: IAutoMovieMotionHumanLieDown.IPose = standQuietKey(context.body);
  const floorFeet: FootTargets = squat
    ? prepareSymmetricFeet(context.body)(entered, stood)
    : {};
  const clock = props.phases;
  const opening: number = clock.time(props.start);
  // Each arrival's time, its name resolved once.
  const arrivals: number[] = route.map(
    (s: IAutoMovieMotionHumanBase.IRiseStage<Instant>): number =>
      clock.time(s.time),
  );
  const stances: IAutoMovieMotionHumanSupport.IStance[] = route.map(
    (
      s: IAutoMovieMotionHumanBase.IRiseStage<Instant>,
      i: number,
    ): IAutoMovieMotionHumanSupport.IStance => {
      const seconds: number =
        arrivals[i]! - (i === 0 ? opening : arrivals[i - 1]!);
      if (s.stage === "palmsDown") {
        // The palms take the upper body's weight before the trunk leaves the
        // floor for the hand-and-knee stance (VanSant 1988).
        return {
          contacts: [
            { part: "front", kind: "bear" },
            { part: "leftHand", kind: "bear" },
            { part: "rightHand", kind: "bear" },
          ],
          duration: seconds,
          prefer: PUSH,
          turn: rolls ? 180 : 0,
          event: s.time,
        };
      }
      const stage: Exclude<IAutoMovieMotionHumanBase.RiseStage, "palmsDown"> =
        s.stage;
      return {
        contacts: BEARS[stage].map(
          (part: Bearing): IAutoMovieMotionHumanSupport.IContact => ({
            part:
              part === "lead"
                ? `${lead}Foot`
                : part === "trail"
                  ? `${trail}Knee`
                  : part,
            kind: "bear",
            ...(part === "leftFoot"
              ? floorFeet.left
              : part === "rightFoot"
                ? floorFeet.right
                : {}),
            ...((stage === "halfKneel" && part === `${lead}Foot`) ||
            (stage === "stood" &&
              route[i - 1]?.stage === "halfKneel" &&
              part === `${trail}Foot`)
              ? { step: true }
              : {}),
          }),
        ),
        duration: seconds,
        prefer:
          stage === "stood"
            ? stood
            : stage === "halfKneel"
              ? getUpHalfKneelingPose(lead)
              : GET_UP_POSES[stage],
        turn: rolls ? 180 : 0,
        event: s.time,
      };
    },
  );
  const planned = planSupport({
    ...context,
    params: { stances },
  });
  if (!planned.success) return placeHumanActionResult({
    ...planned,
    value: planned.value === null ? null : { ...planned.value, events: [] },
  }, context);
  return placeHumanActionResult({
    ...planned, value: { ...planned.value, events: [], base: { kind: "standing" } },
  }, context);
}
