import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieBodyMeasure,
  IAutoMovieMotionClockInstant,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanFrame,
  IAutoMovieMotionHumanStageBladeFootwork,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { motionClockResult } from "../../phase-clock/motionClockResult";
import { prepareHumanFramePoint } from "../../reference-frames/prepareHumanFramePoint";
import type { IStageBladeFootworkScheduleProfile } from "./IStageBladeFootworkScheduleProfile";
import type { IStageBladeFootworkScheduleSchedule } from "./IStageBladeFootworkScheduleSchedule";
import type { Window } from "./Window";

/**
 * A blade set's footwork schedule between two floor marks: the style's profile
 * (`PROFILES`), the mark shift (the profile's share of stature unless authored,
 * at most `MAX_TRAVEL` of it) and the duration (the profile's at the reference
 * hip height, scaled by the square root of the hip height); the first foot to
 * travel is the lead going forward, the rear going back, or the side stepped
 * toward; each foot travels over its profile window and plants outside it, and
 * a prop cue rides the same clock.
 * Parameter params: The style, direction, lead, distance, duration and prop cue.
 * Parameter measure: The body's stature and hip height.
 * Parameter yaw: The entry heading, degrees.
 * Parameter feet: The entry feet.
 * Returns the schedule or every invalid parameter in declaration order.
 */
export function stageBladeFootworkSchedule(
  params: IAutoMovieMotionHumanStageBladeFootwork.IParams,
  measure: Pick<IAutoMovieBodyMeasure, "stature" | "hipHeight">,
  yaw: number,
  feet: Pick<IAutoMovieMotionHumanEntryState["feet"], "left" | "right">,
  filmTime: number,
): IAutoMovieResult<IStageBladeFootworkScheduleSchedule, IAutoMovieMotionError, null> {
  const profile: IStageBladeFootworkScheduleProfile = PROFILES[params.style];
  const stature: number = measure.stature;
  const distance: number = params.distance ?? profile.travel * stature;
  const end: number = params.duration ??
    profile.duration * Math.sqrt(measure.hipHeight / REFERENCE_HIP);
  const errors: IAutoMovieMotionError[] = [];
  for (const [axis, value, maximum, unit, open] of [
    ["distance", distance, MAX_TRAVEL * stature, "m", "minimum"],
    ["duration", end, null, "s", "minimum"],
    ["propCue", params.propCue, 1, "", undefined],
  ] as const) {
    if (value === undefined) continue;
    const admitted: ReturnType<typeof admitHumanNumericRange> =
      admitHumanNumericRange(axis, value, {
        kind: "range", minimum: 0, maximum, unit,
        ...(open === undefined ? {} : { open }),
      });
    if (!admitted.success)
      for (const error of admitted.errors)
        errors.push({ ...error, location: { ...error.location, filmTime } });
  }
  if (errors.length !== 0) return { success: false, value: null, errors };
  const heading: IAutoMovieMotionHumanFrame = {
    origin: { x: 0, y: 0, z: 0 },
    yaw,
  };
  const place: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint(heading);
  const forward: IAutoMovieVector3 = place(DIRECTIONS.forward);
  const lead: AutoMovieHumanSide =
    params.lead ??
    (AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(feet.left.ankle, feet.right.ankle),
      forward,
    ) > 0
      ? "left"
      : "right");
  const first: AutoMovieHumanSide =
    params.direction === "forward"
      ? lead
      : params.direction === "back"
        ? opposite(lead)
        : params.direction;
  const travel: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    place(DIRECTIONS[params.direction]),
    distance,
  );
  const [firstWindow, followingWindow] = profile.windows;
  const instants: IAutoMovieMotionClockInstant[] = [
    { name: "firstLift", time: end * firstWindow[0] },
    { name: "firstSettle", time: end * firstWindow[1] },
    { name: "followLift", time: end * followingWindow[0] },
    { name: "followSettle", time: end * followingWindow[1] },
  ];
  if (params.propCue !== undefined)
    instants.push({
      name: "propCue",
      time: end * params.propCue,
    });
  const clock: ReturnType<typeof motionClockResult> = motionClockResult(end, instants, filmTime);
  if (!clock.success) return clock;
  const value: IStageBladeFootworkScheduleSchedule = {
    profile,
    first,
    travel,
    clock: clock.value,
    contacts: [
      ...plants(first, firstWindow),
      ...plants(opposite(first), followingWindow),
    ],
  };
  return { ...clock, value };
}

/**
 * The closed set of authored horizontal stage directions.
 */
const DIRECTIONS: Readonly<
  Record<IAutoMovieMotionHumanStageBladeFootwork.Direction, IAutoMovieVector3>
> = {
  forward: { x: 0, y: 0, z: 1 },
  back: { x: 0, y: 0, z: -1 },
  left: { x: 1, y: 0, z: 0 },
  right: { x: -1, y: 0, z: 0 },
};

/**
 * The AJKF descriptions of sliding footwork inform ground clearance in the
 * kendo profile. Foil studies distinguish foot travel and whole-body carry by
 * measure. The foil profile is the general fencing step; the epee step is
 * shorter and more measured, as a weapon whose whole body is target keeps its
 * distance, and the sabre step longer and quicker, as the fastest of the three
 * weapons. All numbers here are provisional film timings and scales, including
 * the deliberate cast timing for the armoured profile.
 * ://www.kendo.or.jp/knowledge/books/kendogijutsu_01/
 * ://pmc.ncbi.nlm.nih.gov/articles/PMC13050851/
 * @see https://www.kendo.or.jp/knowledge/books/kendogijutsu_01/
 * @see https://pmc.ncbi.nlm.nih.gov/articles/PMC13050851/
 */
const PROFILES: Readonly<
  Record<
    IAutoMovieMotionHumanStageBladeFootwork.Style,
    IStageBladeFootworkScheduleProfile
  >
> = {
  fencing: {
    windows: [
      [0.06, 0.4],
      [0.49, 0.82],
    ],
    travel: 0.14,
    lift: 0.014,
    follow: 3,
    duration: 0.55,
  },
  foil: {
    windows: [
      [0.06, 0.4],
      [0.49, 0.82],
    ],
    travel: 0.14,
    lift: 0.014,
    follow: 3,
    duration: 0.55,
  },
  epee: {
    windows: [
      [0.08, 0.44],
      [0.53, 0.86],
    ],
    travel: 0.12,
    lift: 0.012,
    follow: 2,
    duration: 0.65,
  },
  sabre: {
    windows: [
      [0.05, 0.36],
      [0.42, 0.76],
    ],
    travel: 0.15,
    lift: 0.016,
    follow: 4,
    duration: 0.45,
  },
  kendo: {
    windows: [
      [0.05, 0.43],
      [0.47, 0.85],
    ],
    travel: 0.12,
    lift: 0,
    follow: 1,
    duration: 0.62,
  },
  armoured: {
    windows: [
      [0.12, 0.51],
      [0.6, 0.91],
    ],
    travel: 0.11,
    lift: 0.025,
    follow: 4,
    duration: 0.85,
  },
};

/**
 * Reference hip height in metres for the profile's body-scaled edit length.
 */
const REFERENCE_HIP: number = 0.93;

/**
 * The longest authored mark shift in shares of actor stature.
 */
const MAX_TRAVEL: number = 0.23;

/**
 * Both fixed intervals of a foot's ground contact outside its travel window.
 */
function plants(
  side: AutoMovieHumanSide,
  window: Window,
): IAutoMovieMotionHumanContactWindow[] {
  const part: "leftFoot" | "rightFoot" =
    side === "left" ? "leftFoot" : "rightFoot";
  return [
    {
      part,
      kind: "plant",
      start: 0,
      end: window[0],
      support: { kind: "ground" },
    },
    {
      part,
      kind: "plant",
      start: window[1],
      end: 1,
      support: { kind: "ground" },
    },
  ];
}

/**
 * The other side of the supplied side.
 */
function opposite(side: AutoMovieHumanSide): AutoMovieHumanSide {
  return side === "left" ? "right" : "left";
}

export type { IStageBladeFootworkScheduleProfile } from "./IStageBladeFootworkScheduleProfile";
export type { IStageBladeFootworkScheduleSchedule } from "./IStageBladeFootworkScheduleSchedule";
