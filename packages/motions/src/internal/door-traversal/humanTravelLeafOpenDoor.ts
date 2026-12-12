import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanTravelLeaf,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { placeHumanActionResult } from "../action-preparation/placeHumanActionResult";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareStand } from "../locomotion/prepareStand";
import type { HumanTravelLeafOpenDoorInstant as Instant } from "./HumanTravelLeafOpenDoorInstant";
import { humanTravelLeafWalkPlan } from "./humanTravelLeafWalkPlan";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Opening a door by its handle and holding it while the leaf swings: the hand
 * reaches the handle, closes on it and goes with it, the person standing while
 * the arm keeps the handle from there and walking round with the leaf when it
 * would not.
 * Register `HumanTravelLeaf.openDoor` to use it.
 *
 * The leaf's swing is the scene's: the door is a prop whose handle moves within
 * it, and the hand follows the handle at every second
 * (`AutoMovieMotionHumanGrip.on`, one planned arm over the reach and the hold,
 * clear of the body). The reach is an aimed movement onto the handle, timed at
 * the performer's skill by its distance and the handle's width
 * (`IAutoMovieMotionHumanPhasesAimed`); a handle below the standing reach,
 * such as a car door's, is taken leaning toward it (the reach's lean
 * recourse, solved on the base beneath), the shoulder carried forward over the
 * handle. The body stands on its entry feet (`AutoMovieMotionHumanBase.stand`)
 * while the arm's own fit keeps the hand on the handle from there through the
 * leaf's swing (`humanTravelLeafHolds`). Otherwise it keeps the place relative
 * to the leaf it took the handle from, walking backward and round with it,
 * facing it, at the handle's pace (`humanTravelLeafWalk`), so the arm holds the
 * handle from the stance it took it in. Events: `held`, when the hand has
 * closed on the handle, with the grip's own (`grip`, `gripClosed`) and the
 * walk's footfalls.
 *
 * Refuses (affordance, `handle`) when the door names no such point, (parameter,
 * `duration`) when the hold would end before the hand reaches the handle,
 * (reach, `handle`) when the leaf swings faster than the person can walk round
 * with it, naming the largest swing followed, and as the grip and its reach
 * refuse a handle the arm cannot keep.
 */
/**
 * Open a door by its handle and hold it for the action's duration.
 */
export function humanTravelLeafOpenDoor(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTravelLeaf.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanTravelLeaf.IParams = context.params;
  const side: AutoMovieHumanSide = p.hand ?? "right";
  const door: IAutoMovieMotionHumanPropReader = context.prop(p.door);
  if (door.prop.points[p.handle] === undefined)
    return refuseHumanMotion({
      kind: "affordance",
      axis: "handle",
      value: p.handle,
      feasible: {
        kind: "alternatives",
        values: Object.keys(door.prop.points),
      },
      reason: `${p.door} has no point ${p.handle} to take hold of`,
      fix: "name one of the door's points",
    });
  const handle: IAutoMovieMotionFrameTargetSite = {
    type: "site",
    entity: p.door,
    site: p.handle,
  };

  // The reach: from the entering hand to the handle, onto a target as
  // wide as the handle's grip (its aperture, or the hand's breadth).
  const affordance: IAutoMovieAffordance | undefined =
    door.prop.affordances?.find(
      (a: IAutoMovieAffordance): boolean => a.id === p.handle,
    );
  const handAt: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, {
    target: { type: "link", link: `${side}Hand` },
  })(0);
  if (!handAt.success) return handAt;
  const handleAt: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(context, { target: handle })(0);
  if (!handleAt.success) return withContactWarnings(handleAt, handAt);
  const reach: number = AutoMovieEngineVector3.distance(handAt.value.position, handleAt.value.position);
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Instant>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        {
          name: "reach",
          length: {
            type: "aimed",
            reach,
            target:
              affordance?.aperture ?? context.body.measure.handBreadth,
          },
          event: false,
        },
        { name: "held", length: { type: "at", time: p.duration } },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, handAt, handleAt);
  const phases: IAutoMovieMotionHumanPhases<Instant> = timed.value;
  const warnings: IAutoMovieMotionError[] = [...(handAt.warnings ?? []), ...(handleAt.warnings ?? []), ...(timed.warnings ?? [])];
  if (!(phases.time("held") < p.duration))
    return { ...refuseHumanMotion({
      kind: "parameter",
      axis: "duration",
      value: p.duration,
      feasible: {
        kind: "range",
        minimum: phases.time("held"),
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: `the hand reaches the handle ${phases.time("held").toFixed(3)} s in, so a door held for ${p.duration} s is never held`,
      fix: "hold the door longer",
    }), ...notices() };
  // Standing while the arm holds the handle from there; walking round
  // with the leaf, the take's stance kept in its frame, once standing
  // would lose it.
  const entry: ReturnType<typeof AutoMovieMotionHumanBase.requireStanding> =
    AutoMovieMotionHumanBase.requireStanding(context);
  warnings.push(...(entry.warnings ?? []));
  if (!entry.success) return { ...entry, ...notices() };
  const stood: ReturnType<ReturnType<typeof prepareStand>> =
    prepareStand({ ...context, params: {} })(phases.end);
  warnings.push(...(stood.warnings ?? []));
  if (!stood.success) return { ...stood, ...notices() };
  const standing: IAutoMovieMotionHumanActionPlan = {
    ...stood.value,
    events: [],
  };
  const walked: ReturnType<typeof humanTravelLeafWalkPlan> =
    humanTravelLeafWalkPlan(context, {
      duration: phases.end,
      take: phases.time("held"),
      handle,
      side,
      standing,
    });
  if (!walked.success && (walked.value === null || walked.value.end <= 0))
    return withContactWarnings({ ...walked, value: null }, { warnings });
  const placed: ReturnType<typeof placeHumanActionResult> = placeHumanActionResult(
    walked.success ? { ...walked, value: walked.value ?? standing } : walked, context,
  );
  warnings.push(...(placed.warnings ?? []));
  if (!placed.success) {
    if (placed.value === null) return { ...placed, value: null, ...notices() };
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { end: placed.value.end, events: (): [] => [] },
      base: { ...placed, ...notices(), value: prepareHumanPlan(placed.value) },
      parts: [],
    });
  }
  const preparedBase: ReturnType<typeof prepareHumanPlan> = prepareHumanPlan(placed.value);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [
        { target: "walk", window: { start: 0, end: 1 }, blend: "deliberate" },
      ],
    }),
    yields: ["head"],
    phases,
    base: { success: true, value: preparedBase, ...notices() },
    parts: [
      AutoMovieMotionHumanGrip.on(
        context,
        {
          phases,
          target: handle,
          side,
          start: "start",
          time: "held",
          take: false,
          // A handle below or beyond the standing reach, such as a
          // car door's, is taken leaning toward it, the shoulder carried
          // forward over the handle, as master's door law took it; the
          // act's lean leans none where the handle is within reach.
          recourse: ["lean"],
          // The reach's recourse judges the handle on this base, as
          // the reach check at prepare does.
          beneath: preparedBase,
          // The closure opens the hand on the way, fitted to the
          // leaning reach.
          digits: { open: "closure" },
        },
      ),
    ],
  });

  function notices(): Pick<ReturnType<typeof humanTravelLeafOpenDoor>, "warnings"> {
    return warnings.length === 0 ? {} : { warnings };
  }
}
