import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineGravity,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanPostureHeading } from "../body-kinematics/humanPostureHeading";
import type { IHumanWalkGround } from "../walking-terrain/IHumanWalkGround";
import { prepareHumanWalkGround } from "../walking-terrain/prepareHumanWalkGround";
import type { IHumanWalkPlan } from "./IHumanWalkPlan";
import type { IHumanWalkStep } from "./IHumanWalkStep";
import type { IWalkPath } from "./IWalkPath";
import { FASTEST } from "./plan-human-walk/FASTEST";
import { FROUDE } from "./plan-human-walk/FROUDE";
import type { IHumanWalkTiming } from "./plan-human-walk/IHumanWalkTiming";
import { LONGEST } from "./plan-human-walk/LONGEST";
import { ankleMiddle } from "./plan-human-walk/ankleMiddle";
import { entered } from "./plan-human-walk/entered";
import { entrainedTiming } from "./plan-human-walk/entrainedTiming";
import { ownTiming } from "./plan-human-walk/ownTiming";
import { prepareAnkleAt } from "./plan-human-walk/prepareAnkleAt";
import { prepareFacing } from "./plan-human-walk/prepareFacing";
import { prepareTrailing } from "./plan-human-walk/prepareTrailing";
import { prepareWay } from "./plan-human-walk/prepareWay";
import { turnCenter } from "./plan-human-walk/turnCenter";
import { prepareWalkPath } from "./prepareWalkPath";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Plans whole footfalls along a floor path and ends with the feet side by side.
 *
 * People of different leg length walk alike at equal Froude number
 * `Fr = v^2 / (g l)`, `l` the hip height (Alexander 1984). A step is
 * `1.2 l Fr^(1/4)` (Grieve and Gear 1966), at most the two legs' reach at the
 * hip's range. The count is the nearest whole number of such steps that keeps
 * each within that reach, and the period is the step over the pace's speed, so
 * the walk crosses its way at that speed; each step's period is stretched by
 * the performer's seeded stride-time variability (`ownTiming`), or an
 * entrained walk keeps its partner's step times (`entrainedTiming`). The walk
 * stops with the pelvis over the floor point it ends at, the root behind it by
 * the pelvis's rest offset from the rig's origin.
 * A foot swings 40 % of its stride, so a double support lasts a tenth of it
 * (Perry and Burnfield). The comfortable pace is Froude 0.25, the metabolic
 * minimum (PMID 21653821); a walk becomes a run past 0.5 (Alexander 1984).
 */
export function planHumanWalk(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanStep.IMeasureLocomote,
  opening: number = 0,
): IAutoMovieResult<IHumanWalkPlan, IAutoMovieMotionError, null> {
  const located: IAutoMovieMotionHumanActionContext = opening === 0 ? context : { ...context, offset: context.offset + opening };
  const hip: number = context.body.measure.hipHeight;
  const weight: number = AutoMovieEngineGravity.STANDARD * hip;
  const speed: number =
    typeof props.speed === "number"
      ? props.speed
      : Math.sqrt(
          (props.speed === "slow"
            ? FROUDE.slow
            : props.speed === "fast"
              ? FROUDE.fast
              : FROUDE.normal) * weight,
        );
  const fastest: number = Math.sqrt(FASTEST * weight);
  if (speed <= 0 || speed > fastest)
    return humanValidationFailure(located, [{
      kind: "parameter",
      axis: "speed",
      value: speed,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: fastest,
        unit: "m/s",
        open: "minimum",
      },
      reason: `this body walks at up to ${fastest.toFixed(2)} m/s, and ${speed} m/s was asked`,
      fix: "walk slower, or use the run mode",
    }]);
  // The pace's step in hip heights, then it and the longest step in metres.
  const natural: number = Math.min(
    LONGEST,
    1.2 * Math.pow((speed * speed) / weight, 0.25),
  );
  const full: number = (props.stride ?? 1) * hip * natural;
  const longest: number = (props.stride ?? 1) * hip * LONGEST;
  const floor: IAutoMovieVector3 = AutoMovieEngineVector3.horizontal(
    context.entry.posture.root,
  );
  const admittedGround: ReturnType<typeof prepareHumanWalkGround> | undefined =
    props.ground === undefined
      ? undefined
      : prepareHumanWalkGround(located, props.ground);
  if (admittedGround?.success === false) return admittedGround;
  const ground: IHumanWalkGround | undefined = admittedGround?.value;
  const terrain: IHumanWalkPlan["ground"] = ground === undefined
    ? undefined
    : { entry: ground.height(floor), height: ground.height };
  const path: IWalkPath = prepareWalkPath([floor, ...(props.path ?? [floor])]);
  const count: number =
    path.length === 0
      ? 2 * (props.cycles ?? 1)
      : Math.max(
          1,
          Math.round(path.length / full),
          Math.ceil(path.length / longest),
        );
  const stride: number = path.length / count;
  // The pace's speed holds over the rounded steps: a shorter step comes
  // quicker, a longer one slower.
  const period: number = (path.length === 0 ? full : stride) / speed;
  const entrained: ReturnType<typeof entrainedTiming> | undefined = props.entrain === undefined
    ? undefined : entrainedTiming(located, props.entrain, count + 1);
  if (entrained?.success === false) return entrained;
  const timing: IHumanWalkTiming = entrained?.value ?? ownTiming(context, period, count + 1);
  const center: IAutoMovieVector3 | undefined = turnCenter(
    context,
    props,
    path,
  );
  const way: (along: number) => number = prepareWay(
    context,
    props.facing,
    path,
    full,
  );
  const inPlace: boolean = path.length === 0 || center !== undefined;
  const facing: (along: number, footfall: number) => number = prepareFacing(
    way,
    props.face,
    path.length,
    count,
    inPlace,
  );
  const lead: AutoMovieHumanSide =
    props.lead ??
    prepareTrailing(context)((inPlace ? props.face : undefined) ?? way(0));
  const other: AutoMovieHumanSide = lead === "left" ? "right" : "left";
  // The closing pair is laid about the pelvis's rest place over the floor, at
  // the ankles' rest height, so the pelvis stops over the end of the way.
  const pelvis: IAutoMovieVector3 = AutoMovieEngineVector3.horizontal(
    context.body.rest[AutoMovieEngineBoneIndex.hips]!,
  );
  const stance: IAutoMovieVector3 = {
    ...pelvis,
    y: ankleMiddle(
      context.body.rest[AutoMovieEngineBoneIndex.leftFoot]!,
      context.body.rest[AutoMovieEngineBoneIndex.rightFoot]!,
    ).y,
  };
  const leading: ReturnType<typeof prepareAnkleAt> = prepareAnkleAt(
    context,
    lead,
    stance,
  );
  const following: ReturnType<typeof prepareAnkleAt> = prepareAnkleAt(
    context,
    other,
    stance,
  );
  const steps: IHumanWalkStep[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  for (let i = 0; i <= count; ++i) {
    const closes: boolean = i >= count - 1;
    const last: boolean = i === count;
    const along: number = closes ? path.length : (i + 1) * stride;
    const middle: number = last ? along : (i * stride + along) / 2;
    const heading: number = facing(middle, last ? i : i - 0.5);
    const yaw: number = facing(along, i);
    const leads: boolean = i % 2 === 0;
    const side: AutoMovieHumanSide = leads ? lead : other;
    const place: IAutoMovieVector3 = path.at(middle);
    // The closing pair stands the pelvis over the way's end, so the root
    // stops behind it by the pelvis's rest offset. The first closing strike
    // puts one foot on that datum; share its correction with the foot that
    // still bears at the preceding print.
    const support: IAutoMovieVector3 =
      center === undefined && path.length > 0 && closes
        ? AutoMovieEngineVector3.addScaled(
            place,
            AutoMovieEngineQuaternion.rotateVector(
              humanPostureHeading({ yaw, pitch: 0, roll: 0 }),
              pelvis,
            ),
            last ? -1 : -0.5,
          )
        : place;
    const ankle: IAutoMovieVector3 = (leads ? leading : following)(
      center ?? path.at(along),
      yaw,
      center !== undefined || (path.length > 0 && closes),
    );
    const fitted: ReturnType<IHumanWalkGround[AutoMovieHumanSide]["place"]> | undefined =
      ground?.[side].place(ankle, yaw, timing.lands[i]!);
    if (fitted !== undefined) {
      warnings.push(...(fitted.warnings ?? []));
      if (!fitted.success) {
        errors.push(...fitted.errors);
        continue;
      }
    }
    steps.push({
      side,
      ...(fitted?.value ?? { ankle }),
      yaw,
      lifts: timing.lifts[i]!,
      lands: timing.lands[i]!,
      middle: ground === undefined ? support : { ...support, y: ground.height(support) },
      heading,
    });
  }
  const notes: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> = warnings.length === 0 ? {} : { warnings };
  if (errors.length > 0) return { success: false, value: null, errors, ...notes };
  return {
    success: true,
    value: {
      period,
      stride,
      end: timing.lands[count]!,
      entered: [
        entered(context, lead, ground !== undefined),
        entered(context, other, ground !== undefined),
      ],
      ...(terrain === undefined ? {} : { ground: terrain }),
      steps,
    },
    ...notes,
  };
}
