import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanGymnastics,
  IAutoMovieMotionHumanLieDown,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSupport,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

type Instant = "start" | "fold" | "handsDown" | "inverted" | "relax" | "release" | "end" | "ready";

/** The bearing hands, laid by the first stance's solve and kept there. */
const HANDS: readonly IAutoMovieMotionHumanSupport.IContact[] = [
  { part: "leftHand", kind: "bear" },
  { part: "rightHand", kind: "bear" },
];

/** The bearing feet, where the body stands and where the exit sets them. */
const FEET: readonly IAutoMovieMotionHumanSupport.IContact[] = [
  { part: "leftFoot", kind: "bear" },
  { part: "rightFoot", kind: "bear" },
];

/**
 * The inverted line the hands-only stances stay nearest: the whole body a
 * half turn over, the arms in line with the trunk overhead. The stance's
 * solve keeps each wrist in its range and the centre of mass over the palms,
 * so the arms lean over the fingers as far as the wrist's extension requires.
 */
const INVERTED: IAutoMovieMotionHumanLieDown.IPose = {
  pitch: 180,
  roll: 0,
  joints: {
    leftUpperArm: [180, 0, 0],
    rightUpperArm: [180, 0, 0],
  },
};

/**
 * Prepare a handstand kicked up from standing, held and stepped down
 * (`IAutoMovieMotionHumanGymnastics`): five stances of `Base.support`, the
 * fold onto the hands, the inverted stance on the hands alone, its hold, the
 * fold back onto the feet and standing.
 *
 * @param context The occurrence, with the hold and manner bound.
 * @returns The prepared handstand with `inverted` decisive, or findings for
 *   the hold and support plan.
 */
export function prepareHandstand(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanGymnastics.IParams>,
): ReturnType<typeof prepareHumanSupportedAction> {
  const params: IAutoMovieMotionHumanGymnastics.IParams = context.params;
  const entry: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "handstand.entry" });
  const fold: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "handstand.fold" });
  const held: IAutoMovieResult<number, IAutoMovieMotionError, null> =
    admitHumanNumericRange("hold", params.hold, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
  if (!held.success) return held;
  const hold: number = held.value;
  const half: number = entry.value / 2;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<Instant>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(params.manner === undefined ? {} : { manner: params.manner }),
      phases: [
        { name: "fold", length: half, event: false },
        { name: "handsDown", length: half },
        { name: "inverted", length: hold, still: true },
        { name: "relax", length: half },
        { name: "release", length: half },
      ],
      names: { inverted: "ready" },
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<Instant> = clock.value;
  function span(
    from: "start" | "handsDown" | "inverted" | "relax" | "release",
    to: "handsDown" | "inverted" | "relax" | "release" | "end",
  ): number {
    return phases.time(to) - phases.time(from);
  }
  // The fold with the legs standing straight under the hips and the arms
  // hanging straight under the shoulders to the floor: the trunk pitched
  // `handstand.fold` over the hands, each hip and shoulder flexed as far.
  const folded: IAutoMovieMotionHumanLieDown.IPose = {
    pitch: fold.value,
    roll: 0,
    joints: {
      leftUpperLeg: [fold.value, 0, 0],
      rightUpperLeg: [fold.value, 0, 0],
      leftUpperArm: [fold.value, 0, 0],
      rightUpperArm: [fold.value, 0, 0],
    },
  };
  const stood: IAutoMovieMotionHumanLieDown.IPose = {
    pitch: 0,
    roll: 0,
    joints: AutoMovieMotionHumanPose.RISING.stood,
  };
  const stances: IAutoMovieMotionHumanSupport.IStance[] = [
    {
      contacts: [...FEET, ...HANDS],
      duration: span("start", "handsDown"),
      event: "handsDown",
      prefer: folded,
    },
    {
      contacts: HANDS,
      duration: span("handsDown", "inverted"),
      event: "inverted",
      prefer: INVERTED,
    },
    // A held handstand stays on the inverted stance; none is held at a zero
    // hold.
    ...(hold > 0
      ? [
          {
            contacts: HANDS,
            duration: span("inverted", "relax"),
            event: "relax",
            prefer: INVERTED,
          },
        ]
      : []),
    {
      contacts: [...FEET, ...HANDS],
      duration: span("relax", "release"),
      event: "release",
      prefer: folded,
    },
    {
      contacts: FEET,
      duration: span("release", "end"),
      event: "standing",
      prefer: stood,
    },
  ];
  const prepared: ReturnType<typeof prepareHumanSupportedAction> = prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, { stances, ends: { kind: "standing" } }),
    (supported: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof prepareHumanSupportedAction> => {
      return AutoMovieMotionHumanAuthoring.prepareResult(context, {
        phases,
        base: {
          ...supported,
          defaults: [...supported.defaults, entry.use, fold.use],
        },
        parts: [],
        family: "gymnastics",
        yields: ["head"],
        decisive: "inverted",
      });
    },
  );
  return clock.warnings === undefined ? prepared : {
    ...prepared,
    warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
