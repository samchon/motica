import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCoupled,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanEffectorHand,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanReach,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { SupportWalkInstant } from "./SupportWalkInstant";
import { prepareSupportWalk } from "./prepareSupportWalk";

/**
 * `AutoMovieMotionHumanSocial.supportedWalk`.
 *
 * @param context The helped person's context and the two helpers.
 * @returns The prepared drape and walk.
 */
export function humanCoupledSupportedWalk(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCoupled.ISupportedWalk>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const { helper, second } = context.params;
  interface IDrape {
    goal: IAutoMovieMotionHumanEffectorGoal;
    travel: number;
  }
  function drawn(
    side: AutoMovieHumanSide,
    subject: string,
  ): IAutoMovieResult<IDrape, IAutoMovieMotionError, null> {
    const relative: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareRelative>> = AutoMovieMotionHumanFrame.prepareRelative(context, {
      target: {
        type: "site",
        entity: subject,
        site: side === "left" ? "neckLeft" : "neckRight",
      },
      in: { type: "root" },
    })(0);
    if (!relative.success) return relative;
    const effector: IAutoMovieMotionHumanEffectorHand = {
      type: "hand",
      side,
      surface: "wrist",
    };
    const goal: IAutoMovieMotionHumanEffectorGoal = {
      effector,
      target: {
        type: "offset",
        of: { type: "root" },
        transform: relative.value,
      },
      align: "contact",
      track: "live",
    };
    const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
      limb: side === "left" ? "leftArm" : "rightArm",
      side,
      target: goal.target,
      effector,
    })(0);
    if (!measured.success) return withContactWarnings(measured, relative);
    return withContactWarnings({ ...measured, value: { goal, travel: measured.value.travel } }, relative);
  }
  const left: ReturnType<typeof drawn> = drawn("left", helper);
  if (!left.success) return left;
  const right: ReturnType<typeof drawn> = drawn("right", second);
  if (!right.success) return withContactWarnings(right, left);
  const transport: ReturnType<typeof AutoMovieMotionHumanVariation.transport> = AutoMovieMotionHumanVariation.transport(context, {
    distance: Math.max(left.value.travel, right.value.travel),
    target: 0,
  });
  if (!transport.success) return withContactWarnings(transport, left, right);
  const support: ReturnType<typeof prepareSupportWalk> = prepareSupportWalk(
    context,
    "helped",
    [
      { role: "helper", subject: helper },
      { role: "second", subject: second },
    ],
    transport.value.duration,
  );
  if (!support.success && support.value === null) return withContactWarnings({ ...support, value: null }, left, right, transport);
  const { phases, walk }: NonNullable<typeof support.value> = support.value!;
  if (!support.success) return withContactWarnings({
    ...support,
    value: AutoMovieMotionHumanAuthoring.prepare(context, {
      phases: { ...phases, events: (): IAutoMovieMotionEvent[] => [] }, base: walk, parts: [], interrupts: {},
    }),
  }, left, right, transport);
  function arm(
    side: AutoMovieHumanSide,
    goal: IAutoMovieMotionHumanEffectorGoal,
  ): IAutoMovieMotionHumanReach.IArm<SupportWalkInstant> {
    return {
      phases,
      side,
      stages: [{ type: "goal", goal, start: "walk", end: "end" }],
      beneath: walk,
      recourse: [],
    };
  }
  const composed: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: walk,
    parts: [
      AutoMovieMotionHumanReach.both(context, {
        left: arm("left", left.value.goal),
        right: arm("right", right.value.goal),
      }),
    ],
    interrupts: {},
  });
  return withContactWarnings(composed, left, right, transport, support);
}
