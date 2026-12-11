import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEffectorHand,
  IAutoMovieMotionHumanReach,
  IAutoMovieMotionHumanPhases,
  IAutoMovieVector3,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanTrace,
  IAutoMovieMotionHumanWipe,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanTrace } from "../../authoring/AutoMovieMotionHumanTrace";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { composeWipe } from "./composeWipe";

/**
 * Wiping a table, counter or other level surface with the flat palm in
 * circles, standing before it.
 *
 * The palm is laid flat on the patch's circle at the point nearest the
 * performer and goes round the circle `count` times (three when the author
 * names none, `wipe.count`), its radius a quarter of the forearm
 * (`wipe.radiusShare`), then returns. `AutoMovieMotionHumanReach.arm` traces
 * the circle. `AutoMovieMotionHumanReach.trajectory` plans the approach and
 * withdrawal so the forearm clears the body. `repeat.speed`, measured on a
 * two-way tool stroke, supplies a provisional pace for the wipe. The circle
 * lies level about the patch's middle, turned
 * with the performer's heading. A patch beyond the standing arm is leaned into
 * by the act's one lean (recourse `lean`), the circle's farthest point kept
 * within the arm's reach with the elbow flexed at least the defaults'
 * `reach.margin` (30 degrees, Morrey et al. 1981). The palm plants on the
 * surface's support over the stroke. The preferred working height lies 200
 * to 250 mm below the elbow (Li, Chang and Zhang 2024, Sensors 24:7056); the
 * law accepts any reachable height and the author places the surface.
 *
 * Events: `ready` and `strokeStart` as the palm lands, `strokeEnd` and
 * `relax` as it lifts.
 *
 * Refusals: `parameter` on `count` for a count that is not a whole number of
 * at least 1; `reach` on the circle's goal or points beyond the lean's reach
 * (`AutoMovieMotionHumanReach.arm`), or an approach or withdrawal that the arm
 * cannot make clear (`AutoMovieMotionHumanReach.trajectory`).
 *
 * Not yet: leaning on the counter with the free hand (Iwakiri et al. 2007), a
 * held cloth as a prop, and the task sequences (dishwashing, laundry, bed
 * making) that chain this with the grasp, affordance and bend laws.
 */
export function wipe(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanWipe.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanWipe.IParams = context.params;
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    params.hand,
  );
  function defaulted(
    key: IAutoMovieMotionHumanDefault.Key,
  ): IAutoMovieMotionHumanDefault.INumbered {
    return AutoMovieMotionHumanDefaults.number(context, { key });
  }
  const counted: IAutoMovieMotionHumanDefault.INumbered | undefined =
    params.count === undefined ? defaulted("wipe.count") : undefined;
  const turns: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "count",
    params.count ?? counted!.value,
    { kind: "range", minimum: 1, maximum: null, unit: "", whole: true },
  );
  if (!turns.success) return humanValidationFailure(context, turns.errors);
  // The circles lie on the aimed surface point, yawed to the entry heading.
  const point: ReturnType<typeof readHumanValidation<IAutoMovieVector3>> =
    readHumanValidation(context, (): IAutoMovieVector3 => context.prepareAim(params.on)(context.offset).point);
  if (!point.success) return point;
  const placement: ReturnType<typeof AutoMovieMotionHumanFrame.ofResult> =
    AutoMovieMotionHumanFrame.ofResult(context, {
      target: { kind: "point", at: point.value, frame: "world" },
      facing: "entry",
    });
  if (!placement.success) return placement;
  const frame: IAutoMovieMotionFrameTarget = placement.value;
  const radius: IAutoMovieMotionHumanDefault.INumbered =
    defaulted("wipe.radiusShare");
  const path: IAutoMovieMotionHumanTrace.IPath = {
    type: "circle",
    radius: radius.value * context.body.measure.forearm,
    start: "near",
    turns: turns.value,
  };
  const palm: IAutoMovieMotionHumanEffectorHand = { type: "hand", side, surface: "palm" };
  const opening: ReturnType<typeof AutoMovieMotionHumanTrace.start> = AutoMovieMotionHumanTrace.start(
    context,
    { path, frame },
  );
  if (!opening.success) return withContactWarnings(opening, placement);
  const start: IAutoMovieMotionFrameTarget = opening.value;
  const measured: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(context, (): number =>
    AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: `${side}Arm`,
      side,
      target: start,
      effector: palm,
    })(0).travel,
  );
  if (!measured.success) return withContactWarnings(measured, placement, opening);
  const travel: number = measured.value;
  const speed: IAutoMovieMotionHumanDefault.INumbered =
    defaulted("repeat.speed");
  const length: ReturnType<typeof AutoMovieMotionHumanTrace.length> = AutoMovieMotionHumanTrace.length(context, { path, frame, speed: speed.value });
  if (!length.success) return withContactWarnings(length, placement, opening, measured);
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      ...(params.manner === undefined ? {} : { manner: params.manner }),
      phases: [
        {
          name: "reach",
          length: { type: "transport", reach: travel },
          event: false,
        },
        {
          name: "strokeStart",
          length: length.value,
        },
        { name: "strokeEnd", length: { type: "transport", reach: travel } },
      ],
      names: { strokeStart: "ready", strokeEnd: "relax" },
    });
  if (!timed.success) return withContactWarnings(timed, placement, opening, measured, length);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  const support: IAutoMovieMotionHumanContactWindow["support"] =
    params.on.kind === "prop"
      ? { kind: "prop", subject: params.on.subject }
      : { kind: "ground" };
  const stroke: ReturnType<typeof AutoMovieMotionHumanReach.prepareArm> = AutoMovieMotionHumanReach.prepareArm(
    context,
    {
      phases,
      side,
      stages: [
        {
          type: "trace",
          path,
          frame,
          effector: palm,
          align: "contact",
          start: "strokeStart",
          end: "strokeEnd",
        },
      ],
      start: "start",
      back: "end",
      // The elbow at least strain among the places the trunk allows: the
      // entry's own bend side, from a hanging arm, drops the elbow onto the
      // hip and the circle's near point ends inside it.
      elbow: { type: "strain" },
      recourse: ["lean"],
      shape: "flat",
    },
  );
  const base: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(context, { phases });
  const preparedWarnings: readonly IAutoMovieMotionError[] =
    withContactWarnings(stroke, placement, opening, measured, length, timed).warnings ?? [];
  if (!stroke.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases,
      base,
      parts: [{ ...stroke, ...(preparedWarnings.length === 0 ? {} : { warnings: preparedWarnings }) }],
    });
  const traced: IAutoMovieMotionHumanPreparedPart = joinHumanParts([...stroke.value.base, stroke.value.part]);
  return composeWipe(context, {
    base,
    traced,
    side,
    phases,
    support,
    defaults: [
      ...(counted === undefined ? [] : [counted.use]),
      radius.use,
      speed.use,
    ],
    warnings: preparedWarnings,
    transport: (goal: IAutoMovieMotionHumanReach.ITracedGoal): ReturnType<typeof AutoMovieMotionHumanReach.trajectory> =>
      AutoMovieMotionHumanReach.trajectory(context, goal),
  });
}
