import type {
  AutoMovieHumanSide,
  IAutoMovieMotionClock,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanAthletics,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBearing } from "../../authoring/AutoMovieMotionHumanBearing";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { SIDES } from "../reference-frames/SIDES";
import { handEffectorFrame } from "../striking-body/handEffectorFrame";
import { ATHLETICS_ACTION_NAME } from "./ATHLETICS_ACTION_NAME";
import type { ISprintSetPalm } from "./ISprintSetPalm";
import { SPRINT_START_INTERRUPTS } from "./SPRINT_START_INTERRUPTS";
import { planSprintStart } from "./planSprintStart";

/**
 * Prepare the sprint set and the optional drive away from the blocks.
 *
 * The legs, trunk and feet are the sprint plan's (`planSprintStart`). Each
 * hand is a bearing (`AutoMovieMotionHumanBearing.bear`): its arm leaves the
 * hanging rest at the start, lays the bridge on the line where the set's fit
 * stands it by `set`, bears through the gun, and with a drive leaves the line
 * at `release` and is back at rest by block exit; its window is the hand's
 * own contact, which no limb track releases.
 *
 * Refuse a negative hold, a nonpositive drive or a named pair of blocks that
 * cannot support the requested foot placement.
 */
export function prepareSprintStart(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanAthletics.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const result: ReturnType<typeof planSprintStart> = planSprintStart(context);
  const planned: typeof result.value = result.value;
  if (planned === null) return noHumanMotionValue(result);
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(
    { ...result, value: planned.plan }, context,
  );
  if (placed.value === null) return noHumanMotionValue(placed);
  const start: typeof placed.value = placed.value;
  const base: ReturnType<typeof prepareHumanPlan> = prepareHumanPlan(start);
  function partial(): IAutoMovieMotionHumanPreparedPart {
    return {
      ...base,
      events: [],
      contacts: base.contacts.filter(({ part }: IAutoMovieMotionHumanPreparedPart["contacts"][number]): boolean =>
        part !== "leftHand" && part !== "rightHand"),
    };
  }
  if (!placed.success) return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { end: start.end, events: (): IAutoMovieMotionEvent[] => [] },
    base: { ...placed, value: partial() },
    parts: [],
    family: ATHLETICS_ACTION_NAME,
  });
  const clock: IAutoMovieMotionClock = planned.clock;
  // The act's instants as phases of fixed seconds: the crouch to the set,
  // the hold to the gun, and with a drive the reaction and the drive.
  const set: number = clock.time("set");
  const gun: number = clock.time("gun");
  const release: number = planned.drives ? clock.time("release") : clock.end;
  type Phase = "onYourMarks" | "set" | "gun" | "release";
  const timing: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase>> =
    AutoMovieMotionHumanPhases.sequenceResult<Phase>(context, {
    phases: [
      { name: "onYourMarks", length: set, fixed: true, event: false },
      { name: "set", length: gun - set, fixed: true },
      ...(planned.drives
        ? [
            { name: "gun" as const, length: release - gun, fixed: true },
            { name: "release" as const, length: clock.end - release, fixed: true },
          ]
        : [{ name: "gun" as const, length: clock.end - gun, fixed: true }]),
    ],
  });
  if (!timing.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { end: start.end, events: (): IAutoMovieMotionEvent[] => [] },
      base: { ...placed, value: partial() },
      parts: [timing],
      family: ATHLETICS_ACTION_NAME,
    });
  const phases: IAutoMovieMotionHumanPhases<Phase | "start" | "end"> = timing.value;
  const crouched: IAutoMovieMotionHumanActionContext =
    AutoMovieMotionHumanAuthoring.over(context, [base]);
  // Each set hand bears on the line (`AutoMovieMotionHumanBearing.bear`): its
  // own bridge (`sprintStartSetHands`) at the frame the set's fit stood it,
  // from `set` through the gun, and with a drive until `release`; without
  // one it bears past the act, so the next act enters on four supports.
  type Arm = ReturnType<typeof AutoMovieMotionHumanBearing.bear<Phase | "start" | "end">>;
  const arms: Arm[] = SIDES.map(
    (side: AutoMovieHumanSide): Arm => {
      const palm: ISprintSetPalm = planned.palms[side];
      return AutoMovieMotionHumanBearing.bear(crouched, {
        phases,
        effector: { type: "hand", side },
        target: {
          type: "world",
          transform: handEffectorFrame(palm.point, palm.facing, palm.forward),
        },
        start: "set",
        ...(planned.drives ? { end: "release" as const } : {}),
        shape: "bridge",
        align: "frame",
        // A set arm bears the body near straight, past the elbow flexion of
        // daily reaches (`reach.margin`): the fit leaves its extension free
        // within the arm's length.
        margin: { type: "share", share: 1 },
        elbow: { type: "preset", preset: "front" },
        // The set's fit already stands the shoulders within the arms' reach,
        // so no lean or step is recruited over the legs the plan places.
        recourse: [],
      });
    },
  );
  const complete: boolean = arms.every((arm: Arm): boolean => arm.success);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: { ...phases, events: (): IAutoMovieMotionEvent[] => [] },
    base: withContactWarnings({ ...timing, value: complete ? base : partial() }, placed),
    parts: arms,
    family: ATHLETICS_ACTION_NAME,
    ...(complete ? { interrupts: SPRINT_START_INTERRUPTS } : {}),
    ...(complete && start.decisive !== undefined ? { decisive: start.decisive } : {}),
  });
}
