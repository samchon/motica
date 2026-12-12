import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanStretch,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanFoot } from "../../authoring/AutoMovieMotionHumanFoot";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { IDENTITY } from "../reference-frames/IDENTITY";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import type { StretchStanceInstant } from "./StretchStanceInstant";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareStretchStandingShift } from "./prepareStretchStandingShift";

/**
 * A stretch or pose held in a split stance: from `enter` the weight shifts
 * over the other foot, the `moving` foot leaves at `lift`, swings straight back
 * `stride` metres and lands at `landed`, turned out about the vertical through
 * its footprint by `turn` degrees; from there the body moves from the
 * `planted` key into the `stretched` one by `reachEnd`, holds it, and from
 * `release` returns to `planted`; at `gathered` the foot leaves again, swings
 * forward and lands on its entry place at `returned`, and from `settled` the
 * act stands on both feet in the `standing` key.
 *
 * The weight moves over the foot that stays before the other leaves it and
 * stays there until that foot is down again, as a step is begun and ended
 * (Jian et al. 1993): with the pelvis level and the trunk upright, both legs
 * lean over their ankles until the hips stand over the middle of that foot's
 * sole (Winter 1995, the hip load and unload of the mediolateral shift), and
 * the fit keeps the centre of mass over the bearing feet at every key and
 * mid-swing. Once the foot lands, the weight moves onto both feet.
 *
 * The shift and the return to the middle are each a third of the entry
 * seconds, each swing and each move between the landed stance and the pose
 * two thirds, so the centre, held over the front foot until mid-swing, trails
 * the swinging foot, and the act stands 0.3 s after the foot returns
 * (provisional; ACSM's Guidelines, 11th ed., the split stance).
 *
 * @param context The standing entry and the stretch.
 * @param props The moving foot, its stride and turn, the keys, the entry
 *   seconds, the hold and the defaults read for them.
 * @returns The prepared stretch.
 */
export function stretchStance(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStretch.IParams>,
  props: {
    moving: AutoMovieHumanSide;
    stride: number;
    turn: number;
    planted: IAutoMovieMotionHumanExerciseKey.IKey;
    stretched: IAutoMovieMotionHumanExerciseKey.IKey;
    standing: IAutoMovieMotionHumanExerciseKey.IKey;
    enter: number;
    hold: number;
    uses: readonly IAutoMovieMotionHumanDefault.IUse[];
  },
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const other: AutoMovieHumanSide = props.moving === "right" ? "left" : "right";
  const step: number = props.enter / 3;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<StretchStanceInstant>> =
    AutoMovieMotionHumanPhases.sequenceResult<StretchStanceInstant>(context, {
      ...(context.params.manner === undefined ? {} : { manner: context.params.manner }),
      phases: [
        { name: "enter", length: step },
        { name: "lift", length: 2 * step },
        { name: "landed", length: 2 * step },
        { name: "reachEnd", length: props.hold, still: true },
        { name: "release", length: 2 * step },
        { name: "gathered", length: 2 * step },
        { name: "returned", length: step },
        { name: "settled", length: SETTLE, still: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<StretchStanceInstant> = clock.value;
  // The footprint, a stride straight behind its entry place, in the pattern's
  // shoulder widths.
  const footprint: IAutoMovieMotionHumanBase.IFootfall<StretchStanceInstant> =
    AutoMovieMotionHumanFoot.pattern<StretchStanceInstant>(context, {
      lead: props.moving,
      pattern: [[true, 0, -props.stride / (2 * context.body.measure.shoulderHalfWidth)]],
      windows: [{ leave: "lift", time: "landed" }],
      clearance: 0,
    }).steps[0]!;
  // A foot turned out turns its toes away from the other foot: the right one
  // clockwise seen from above, a negative turn about the upward vertical.
  const frame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: footprint.target })(0);
  if (!frame.success) return withContactWarnings(frame, clock);
  const place: IAutoMovieRigidTransform = frame.value;
  const target: IAutoMovieMotionHumanBase.IFootfall<StretchStanceInstant>["target"] =
    props.turn === 0
      ? footprint.target
      : {
          type: "turn",
          of: footprint.target,
          from: footprint.target,
          to: {
            type: "world",
            transform: {
              position: { ...place.position, y: place.position.y + 1 },
              rotation: IDENTITY,
            },
          },
          degrees: props.moving === "right" ? -props.turn : props.turn,
        };
  const shifted: IAutoMovieMotionHumanExerciseKey.IKey = prepareStretchStandingShift(context, props.standing, other);
  const base: ReturnType<typeof AutoMovieMotionHumanBase.support<StretchStanceInstant>> =
    AutoMovieMotionHumanBase.support<StretchStanceInstant>(context, {
      phases,
      contacts: [
        AutoMovieMotionHumanFoot.entryContact<StretchStanceInstant>(context, other),
        {
          ...AutoMovieMotionHumanFoot.entryContact<StretchStanceInstant>(context, props.moving),
          end: "lift",
        },
        {
          effector: { type: "foot", side: props.moving, point: footprint.point ?? "ball" },
          target,
          start: "landed",
          end: "gathered",
        },
        {
          ...AutoMovieMotionHumanFoot.entryContact<StretchStanceInstant>(context, props.moving),
          start: "returned",
        },
      ],
      keys: [
        { time: "lift", posture: shifted, stop: true },
        { time: "landed", posture: props.planted, stop: true },
        { time: "reachEnd", posture: props.stretched, stop: true },
        { time: "release", posture: props.stretched, stop: true },
        { time: "gathered", posture: props.planted, stop: true },
        { time: "returned", posture: shifted, stop: true },
        { time: "settled", posture: props.standing, stop: true },
      ],
      balance: "static",
      ends: "standing",
    });
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: defineHumanCuts({
      rows: [{ target: "any", window: { start: "settled", end: 1 }, blend: "smooth" }],
    }),
    phases,
    base,
    parts: [prepareHumanPart({ defaults: props.uses })],
  }), clock, frame);
}

/** Seconds the act stands on both feet after the foot returns. */
const SETTLE: number = 0.3;
