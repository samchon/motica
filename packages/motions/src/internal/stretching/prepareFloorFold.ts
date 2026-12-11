import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanFloorStretch,
  IAutoMovieMotionHumanJoints,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { SIDES } from "../reference-frames/SIDES";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareHumanSupportedAction } from "../base/prepareHumanSupportedAction";

/** Fold a seated body over the named extended limb supports. */
export function prepareFloorFold(
  context: IAutoMovieMotionHumanActionContext<
    IAutoMovieMotionHumanFloorStretch.IFold | IAutoMovieMotionHumanFloorStretch.IHurdler
  >,
): ReturnType<typeof prepareHumanSupportedAction> {
  const seatedEntry: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["seated"]);
  if (!seatedEntry.success) return seatedEntry;
  const { enter, hold, release, bend }: typeof context.params = context.params;
  for (const [axis, value, unit] of [["enter", enter, "s"], ["hold", hold, "s"], ["release", release, "s"]] as const) {
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit, open: "minimum",
    });
    if (!admitted.success) return admitted;
  }
  const angle: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("bend[0]", bend[0], {
    kind: "range", minimum: 0, maximum: null, unit: "deg",
  });
  if (!angle.success) return angle;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> = AutoMovieMotionHumanPhases.sequenceResult<string>(context, {
    phases: [
      { name: "enter", length: enter, fixed: true },
      { name: "reached", length: hold, fixed: true },
      { name: "release", length: release, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  const { posture }: typeof context.entry = context.entry;
  const seated: IAutoMovieMotionHumanExerciseKey.IKey = {
    yaw: 0, pitch: posture.pitch, roll: posture.roll, lift: 0, joints: posture.joints,
  };
  const sides: readonly AutoMovieHumanSide[] = "side" in context.params ? [context.params.side] : SIDES;
  const foldedJoints: IAutoMovieMotionHumanJoints.Angles = {
    ...posture.joints,
    spine: [bend[1], 0, 0],
    chest: [bend[2], 0, 0],
  };
  const fold: IAutoMovieMotionHumanExerciseKey.IKey = { ...seated, pitch: bend[0], joints: foldedJoints };
  const seat: ReturnType<typeof floor> = floor("seat");
  if (!seat.success) return withContactWarnings(seat, clock);
  const contacts: IAutoMovieMotionHumanBase.ISupportContact<string>[] = [
    { effector: { type: "region", region: "seat" }, target: seat.value },
  ];
  const warnings: IAutoMovieMotionError[] = [...(clock.warnings ?? []), ...(seat.warnings ?? [])];
  for (const side of sides) {
    const heel: ReturnType<typeof floor> = floor(side === "left" ? "heelLeft" : "heelRight");
    if (!heel.success) return withContactWarnings(heel, { warnings });
    warnings.push(...(heel.warnings ?? []));
    contacts.push({ effector: { type: "foot", side, point: "heel" }, target: heel.value });
  }
  let bendLeg: IAutoMovieMotionHumanBase.ISelfSupportContact<string> | undefined;
  if ("side" in context.params) {
    const straight: AutoMovieHumanSide = context.params.side;
    const other: AutoMovieHumanSide = straight === "left" ? "right" : "left";
    const [open, turn, knee] = context.params.bent;
    foldedJoints[`${other}UpperLeg`] = [90 + bend[0], open, turn];
    foldedJoints[`${other}LowerLeg`] = [knee, 0, 0];
    const { bone, point, normal } = context.body.surfaces.regions[straight === "left" ? "thighInnerLeft" : "thighInnerRight"];
    bendLeg = {
      effector: { type: "foot", side: other, point: "sole" },
      on: { bone, point, normal },
      start: "reached", end: "release",
    };
  }
  for (const side of sides) {
    foldedJoints[`${side}UpperLeg`] = [90 + bend[0], 0, 0];
    foldedJoints[`${side}LowerLeg`] = [0, 0, 0];
  }
  return withContactWarnings(prepareHumanSupportedAction(
    context,
    phases,
    AutoMovieMotionHumanBase.support(context, {
      phases, contacts, ends: "seated",
      ...(bendLeg === undefined ? {} : { selfContacts: [bendLeg] }),
      keys: [
        { time: "start", posture: seated },
        { time: "reached", posture: fold },
        { time: "release", posture: fold },
        { time: "end", posture: seated },
      ],
    }),
    (base: IAutoMovieMotionHumanPreparedPart): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> => AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base: base,
      parts: [],
      decisive: "reached",
    }),
  ), { warnings });

  function floor(site: string): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
    const frame: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target: { type: "site", site } })(0);
    if (!frame.success) return frame;
    return { ...frame, value: { type: "surface", under: frame.value.position } };
  }
}
