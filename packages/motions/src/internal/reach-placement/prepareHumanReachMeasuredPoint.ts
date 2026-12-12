import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanDefaults,
} from "../../authoring/AutoMovieMotionHumanDefaults";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  prepareHumanTrunkPoseTip,
} from "../trunk-pose/prepareHumanTrunkPoseTip";
import type {
  IHumanReachMeasuredPoint as IMeasuredPoint,
} from "./IHumanReachMeasuredPoint";
import type { readHumanEffectorProp } from "./readHumanEffectorProp";
import type { IHumanReachMeasuring as IMeasuring } from "./IHumanReachMeasuring";
import { admitHumanMeasuredReach as admittedReach } from "./admitHumanMeasuredReach";
import { prepareCheckHumanReach } from "./prepareCheckHumanReach";
import { readHumanDefaultNumber as numeric } from "./readHumanDefaultNumber";
import {
  readHumanReachEntryEffector as effectorAtEntry,
} from "./readHumanReachEntryEffector";

/**
 * The measurement that both declared targets and sampled points use: from the
 * limb's root on the entry posture, or on the posture a caller gives (the body
 * the parts beneath carry at the measured second), where the entry effector
 * is carried by the root's displacement before its travel is read. A caller
 * that lays an aligned goal gives the end joint it lays on a posture
 * (`prepareHumanReachLaidEnd`), which is judged instead of the point, on the
 * posture and on each lean tried; the travel stays the effector's own.
 */
export function prepareHumanReachMeasuredPoint(
  context: IAutoMovieMotionHumanActionContext,
  props: IMeasuring,
  held?: ReturnType<typeof readHumanEffectorProp>,
): IAutoMovieResult<
  (
    point: IAutoMovieVector3,
    under?: IAutoMovieMotionHumanPosture,
    end?: IAutoMovieVector3,
    laid?: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>,
  ) => IAutoMovieResult<IMeasuredPoint, IAutoMovieMotionError, null>,
  IAutoMovieMotionError,
  null
> {
  const arm: boolean = props.limb === "leftArm" || props.limb === "rightArm";
  const { limb }: IMeasuring = props;
  const body: IAutoMovieMotionHumanActionContext["body"] = context.body;
  const check: ReturnType<typeof prepareCheckHumanReach> =
    prepareCheckHumanReach(body, limb);
  const tip: ReturnType<typeof prepareHumanTrunkPoseTip> =
    prepareHumanTrunkPoseTip(body);
  const posture: IAutoMovieMotionHumanPosture = context.entry.posture;
  const entry: ReturnType<typeof effectorAtEntry> = held === undefined
    ? effectorAtEntry(context, props)
    : held.success ? { ...held, value: held.value.position } : held;
  if (!entry.success) return entry;
  const stood: IAutoMovieVector3 = entry.value;
  const read: IAutoMovieMotionHumanDefault.IUse[] = [];
  const extent: ReturnType<typeof admittedReach> = admittedReach(context, props, read, stood);
  if (!extent.success) return withContactWarnings(extent, entry);
  const reach: number = extent.value;
  const shoulder: IAutoMovieVector3 = check(posture, stood).root;
  const leaned: IAutoMovieMotionHumanDefault.IValued | undefined = arm
    ? AutoMovieMotionHumanDefaults.value(context, { key: "reach.lean" })
    : undefined;
  const uses: readonly IAutoMovieMotionHumanDefault.IUse[] =
    leaned === undefined ? read : [...read, leaned.use];
  function value(
    point: IAutoMovieVector3,
    under?: IAutoMovieMotionHumanPosture,
    end: IAutoMovieVector3 = point,
    laid?: (posture: IAutoMovieMotionHumanPosture) => IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null>,
  ): IAutoMovieResult<IMeasuredPoint, IAutoMovieMotionError, null> {
    const body: IAutoMovieMotionHumanPosture = under ?? posture;
    const root: IAutoMovieVector3 =
      under === undefined ? shoulder : check(under, end).root;
    const distance: number = AutoMovieEngineVector3.distance(root, end);
    const slack: number = reach - distance;
    // The effector rides its root's displacement on the body beneath (a step,
    // a lean), so its travel is the run the limb itself makes.
    const travel: number = AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(
        point,
        AutoMovieEngineVector3.add(
          stood,
          AutoMovieEngineVector3.subtract(root, shoulder),
        ),
      ),
    );
    const warnings: IAutoMovieMotionError[] = [];
    function measured(lean: number, step: number): ReturnType<typeof value> {
      return {
        success: true,
        value: {
          measured: { distance, reach, slack, lean, step, travel },
          root,
          end,
          uses: slack >= 0 || leaned === undefined ? read : uses,
        },
        ...(warnings.length === 0 ? {} : { warnings }),
      };
    }
    if (slack >= 0 || leaned === undefined)
      return measured(0, Math.max(0, -slack));
    const limit: number = numeric(leaned);
    function short(pitch: number): IAutoMovieResult<number, IAutoMovieMotionError, null> {
      const tipped: IAutoMovieMotionHumanPosture = tip(body, pitch, 0);
      const pointAt: ReturnType<NonNullable<typeof laid>> | undefined = laid?.(tipped);
      if (pointAt?.success === false) return withContactWarnings(pointAt, { warnings });
      warnings.push(...(pointAt?.warnings ?? []));
      return { success: true, value: check(tipped, pointAt?.value ?? end).distance - reach };
    }
    const left: ReturnType<typeof short> = short(limit);
    if (!left.success) return left;
    if (left.value > 0) return measured(limit, left.value);
    let low: number = 0;
    let high: number = limit;
    while (high - low > 0.01) {
      const middle: number = (low + high) / 2;
      const gap: ReturnType<typeof short> = short(middle);
      if (!gap.success) return gap;
      if (gap.value <= 0) high = middle;
      else low = middle;
    }
    return measured(high, 0);
  }
  return withContactWarnings({ success: true, value }, entry, extent);
}
