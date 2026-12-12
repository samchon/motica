import {
  AutoMovieEngineMotionSampling,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanAuthoring,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSurface,
  IAutoMovieMotionHumanSurfaceSnowGlide,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanGrip } from "../../authoring/AutoMovieMotionHumanGrip";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { readHumanActionPlan } from "../action-preparation/readHumanActionPlan";
import { prepareHumanPlan } from "../action-preparation/prepareHumanPlan";
import { prepareSwungArms } from "../carrier-support/prepareSwungArms";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { FORWARD } from "../reference-frames/FORWARD";
import { readHumanFrameProp } from "../reference-frames/readHumanFrameProp";
import { admitSnowGlide } from "../snow/admitSnowGlide";
import type { IPivots } from "./planSnowGlide-operations/IPivots";
import { byShare } from "./planSnowGlide-operations/byShare";
import { prepareHumanSurfaceGlide } from "./prepareHumanSurfaceGlide";
import { preparePivotSurfaceFoot } from "./preparePivotSurfaceFoot";

type ISnowPlan = IAutoMovieMotionHumanAuthoring.IPrepareResult;
type ISnowResult = IAutoMovieResult<ISnowPlan, IAutoMovieMotionError, ISnowPlan | null>;

/**
 * Turn on the selected ski edges or use a Nordic pole and opposite ski on the
 * shared glide. Alpine skiing measures a transfer across opposing edges during
 * the turn (https://doi.org/10.1371/journal.pone.0176975). The distinct Nordic
 * stroke follows the pole and opposite ski phases of Pellegrini et al. (2020,
 * Figure 2, https://pubmed.ncbi.nlm.nih.gov/32439501/). The authored glide
 * supplies speed and stopping. The pole's own prop motion supplies its moving
 * grip.
 * Parameter context: The entered stance and the authored snow technique.
 * Returns: The fitted glide and the named edge or pole transitions.
 * When the edge change or the pole support is
 * infeasible.
 */
export function planSnowGlide(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSurfaceSnowGlide>,
): ISnowResult {
  const params: IAutoMovieMotionHumanSurfaceSnowGlide = context.params;
  if (params.type === "alpine") {
    const transfer: ReturnType<typeof admitSnowGlide> = admitSnowGlide(params.duration, params.edgeTransfer);
    if (!transfer.success) return transfer;
  }

  const glide: ReturnType<typeof prepareHumanSurfaceGlide> = prepareHumanSurfaceGlide(context);
  if (!glide.success) return glide;
  const base: IAutoMovieMotionHumanActionPlan = glide.value;
  if (params.type === "plain") return unaccompanied(base);
  const { share }: ReturnType<
    typeof AutoMovieEngineMotionSampling.prepareMinimumJerk
  > = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  if (params.type === "alpine") {
    const transfer: IAutoMovieMotionHumanSurface.ISkiEdgeTransfer =
      params.edgeTransfer;
    const recovery: number = base.end - transfer.time;
    const preparePivots = (
      edge: IAutoMovieMotionHumanSurface.IBladeEdge,
    ): IPivots => ({
      left: preparePivotSurfaceFoot(edge.pivots.left, FORWARD),
      right: preparePivotSurfaceFoot(edge.pivots.right, FORWARD),
    });
    const firstPivots: IPivots = preparePivots(transfer.first);
    const nextPivots: IPivots = preparePivots(transfer.next);
    return unaccompanied({
      ...base,
      events: [
        ...base.events,
        { name: "edgeChange", time: transfer.time },
      ].sort(byShare),
      posture: (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
        const posture: IAutoMovieMotionHumanPosture =
          base.posture(t, projection, evaluation);
        const first: boolean = t < transfer.time;
        const edge: IAutoMovieMotionHumanSurface.IBladeEdge = first
          ? transfer.first
          : transfer.next;
        const pivot: IPivots = first ? firstPivots : nextPivots;
        const ratio: number = first
          ? t / transfer.time
          : (t - transfer.time) / recovery;
        const weight: number = share(2 * ratio) * (1 - share(2 * ratio - 1));
        const twist: number =
          transfer.counter * weight * Math.sign(edge.degrees);
        const chest: readonly [number, number, number] = posture.joints
          .chest ?? [0, 0, 0];
        return {
          ...posture,
          joints: {
            ...posture.joints,
            chest: [chest[0], chest[1], chest[2] - twist],
          },
          limbs: {
            ...posture.limbs,
            leftLeg: pivot.left(posture.limbs.leftLeg!, edge.degrees * weight),
            rightLeg: pivot.right(
              posture.limbs.rightLeg!,
              edge.degrees * weight,
            ),
          },
        };
      },
    });
  }
  const stroke: IAutoMovieMotionHumanSurface.INordicStroke = params.nordic;
  const { start, end }: typeof stroke.window = stroke.window;
  const catches: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("nordic.window.start", start, {
    kind: "range", minimum: 0, maximum: base.end, unit: "s", open: "both",
  });
  if (!catches.success) return withoutPole(catches);
  const releases: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("nordic.window.end", end, {
    kind: "range", minimum: start, maximum: base.end, unit: "s", open: "both",
  });
  if (!releases.success) return withoutPole(releases);
  const kickedDistance: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("nordic.kick", stroke.kick, {
    kind: "range", minimum: 0, maximum: context.body.measure.shank, unit: "m", open: "minimum",
  });
  if (!kickedDistance.success) return withoutPole(kickedDistance);
  const pole: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, stroke.on);
  if (pole === undefined)
    return withoutPole(refuseHumanMotion({
      kind: "affordance",
      performer: context.subject,
      axis: "nordic.on",
      value: stroke.on,
      reason: "the scene has no prop for the pole stroke",
      fix: "name the pole in the scene",
    }, context.offset, context.entry.posture.root));
  if (!Object.hasOwn(pole.prop.points, stroke.grip) && pole.prop.point === undefined)
    return withoutPole(refuseHumanMotion({
      kind: "affordance",
      performer: context.subject,
      axis: "nordic.grip",
      value: stroke.grip,
      feasible: {
        kind: "alternatives",
        values: Object.keys(pole.prop.points),
      },
      reason: `${stroke.on} has no point named ${stroke.grip}`,
      fix: "name one of the pole's grip points",
    }, context.offset + start, context.entry.posture.root));
  // The opposite ski kicks.
  const kicksRight: boolean = stroke.hand === "left";
  const duration: number = base.end;
  const holding: number = end - start;
  const recovery: number = duration - end;

  // The glide's clock with the pole's catch and release as instants: the
  // glide to the catch, the pole phase to the release, the recovery to the
  // end. A catch at the start or a release at the end names that end.
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        ...(start > 0
          ? [{ name: "glide", length: start, fixed: true, event: false }]
          : []),
        { name: "poleCatch", length: holding, fixed: true },
        ...(end < duration
          ? [{ name: "poleRelease", length: recovery, fixed: true }]
          : []),
      ],
      ...(end < duration ? {} : { names: { end: "poleRelease" } }),
    });
  if (!clock.success) return withoutPole(clock);
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;

  // The glide with the opposite ski's kick through the pole phase.
  const kicked: IAutoMovieMotionHumanActionPlan = {
    ...base,
    posture: (t, projection, evaluation): IAutoMovieMotionHumanPosture => {
      const posture: IAutoMovieMotionHumanPosture = base.posture(
        t,
        projection,
        evaluation,
      );
      const foot: IAutoMovieHumanLimbGoal | undefined = kicksRight
        ? posture.limbs.rightLeg
        : posture.limbs.leftLeg;
      if (foot === undefined) return posture;
      const amount: number = holding === 0
        ? 0
        : share((t - start) / holding) *
          (recovery === 0 ? 1 : 1 - share((t - end) / recovery));
      const kick: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        foot.rotation!,
        {
          x: 0,
          y: 0,
          z: -kickedDistance.value * amount,
        },
      );
      const moved: IAutoMovieHumanLimbGoal = {
        ...foot,
        point: AutoMovieEngineVector3.add(foot.point, kick),
        bend: AutoMovieEngineVector3.add(foot.bend, kick),
      };
      return {
        ...posture,
        limbs: {
          ...posture.limbs,
          ...(kicksRight ? { rightLeg: moved } : { leftLeg: moved }),
        },
      };
    },
  };

  // The pole hand leaves its rest at the start, takes the pole's grip by the
  // catch and rides it as the pole moves (`AutoMovieMotionHumanGrip.on`, one
  // planned arm over the stroke), lets go at the release and is back by the
  // end; the grip's contact window is the grip owner's.
  const placed: ReturnType<typeof prepareBase> = prepareBase(kicked, [
    kicksRight ? "right" : "left",
  ]);
  if (!placed.success) return withContactWarnings(placed, glide, clock);
  const riding: IAutoMovieMotionHumanPreparedPart = placed.value;
  const value: ISnowPlan = {
    phases,
    base: riding,
    parts: [
      AutoMovieMotionHumanGrip.on(context, {
        phases,
        target: { type: "site", entity: stroke.on, site: stroke.grip },
        side: stroke.hand,
        start: "start",
        time: "poleCatch",
        take: false,
        beneath: riding,
        ...(end < duration
          ? { release: "poleRelease", back: "end" }
          : {}),
      }),
    ],
  };
  return withContactWarnings({ success: true, value }, glide, clock, placed);

  function unaccompanied(
    plan: IAutoMovieMotionHumanActionPlan,
  ): ISnowResult {
    const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<string>, IAutoMovieMotionError, null> =
      AutoMovieMotionHumanPhases.sequenceResult(context, {
        phases: [
          { name: "traverse", length: plan.end, fixed: true, event: false },
        ],
      });
    if (!clock.success) return withContactWarnings(clock, glide);
    const placed: ReturnType<typeof prepareBase> = prepareBase(plan);
    if (!placed.success) return withContactWarnings(placed, glide, clock);
    return withContactWarnings({
      success: true, value: { phases: clock.value, base: placed.value, parts: [] },
    }, glide, clock, placed);
  }

  function withoutPole(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): ISnowResult {
    const retained: ISnowResult = unaccompanied(base);
    const warnings: IAutoMovieMotionError[] = [...(failure.warnings ?? []), ...(retained.warnings ?? [])];
    return {
      ...failure,
      value: retained.value,
      errors: retained.success ? failure.errors : [...failure.errors, ...retained.errors],
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  }

  function prepareBase(
    plan: IAutoMovieMotionHumanActionPlan,
    sides?: readonly AutoMovieHumanSide[],
  ): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, ISnowPlan | null> {
    const placed: ReturnType<typeof readHumanActionPlan> = readHumanActionPlan(
      prepareSwungArms(plan, context.body, sides), context,
    );
    if (!placed.success) {
      const prefix: typeof placed.value = placed.value;
      return { ...placed, value: prefix === null ? null : {
        phases: { end: prefix.end, events: (): [] => [] },
        base: prepareHumanPlan(prefix),
        parts: [],
      } };
    }
    return { ...placed, value: prepareHumanPlan(placed.value) };
  }
}
