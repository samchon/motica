import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTargetSite,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBearing,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { prepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { bearingLoad } from "./bearingLoad";
import { roleOf } from "./roleOf";
import { siteOf } from "./siteOf";
import { supportOf } from "./supportOf";
import { windowKind } from "./windowKind";
import { windowPart } from "./windowPart";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Put a body part on a surface and let it carry weight there over a window:
 * the sitting bones on a chair or a partner's lap, the back against a wall, a
 * forearm on a table, a knee on the floor, a hand flat on a desk, a foot on a
 * step.
 */
export function bearingBear<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBearing.IBear<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedPart | null> {
  const duration: number = props.phases.end;
  const start: number = props.phases.time(props.start);
  const measured: ReturnType<typeof bearingLoad> | undefined =
    props.load === undefined
      ? undefined
      : bearingLoad(context, props.load, start);
  const end: number =
    props.end === undefined ? duration : props.phases.time(props.end);
  const bearing: ReturnType<typeof windowPart> = windowPart(
    context,
    props.effector,
  );
  const warnings: IAutoMovieMotionError[] = [
    ...(measured?.warnings ?? []),
    ...(bearing.warnings ?? []),
  ];
  const errors: IAutoMovieMotionError[] = [
    ...(measured?.success === false ? measured.errors : []),
    ...(bearing.success ? [] : bearing.errors),
  ];
  if (props.end !== undefined && props.replaces !== undefined) {
    const released: IAutoMovieMotionHumanContactWindow["part"][] = [];
    for (const effector of props.replaces) {
      const replaced: ReturnType<typeof windowPart> = windowPart(context, effector);
      warnings.push(...(replaced.warnings ?? []));
      if (replaced.success) released.push(replaced.value);
      else errors.push(...replaced.errors);
    }
    if (
      context.entry.supports.length !== 0 &&
      context.entry.supports.every(
        (support: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
          released.includes(support.part),
      )
    )
      errors.push(...refuseHumanMotion({
        kind: "base",
        axis: "replaces",
        value: props.replaces,
        reason:
          "the bearing ends inside the action and replaces every support, leaving the body unsupported",
        fix: "keep a support it does not replace, or let it bear past the action",
      }, context.offset + end).errors);
  }
  if (
    props.effector.type !== "hand" &&
    (props.shape !== undefined ||
      props.align !== undefined ||
      props.exact !== undefined)
  ) {
    const axis: "shape" | "align" | "exact" =
      props.shape !== undefined
        ? "shape"
        : props.align !== undefined
          ? "align"
          : "exact";
    errors.push(...refuseHumanMotion({
      kind: "parameter",
      axis,
      value: props[axis],
      reason: `a bearing ${props.effector.type} does not read the hand's ${axis} setting`,
      fix: "bear a hand, or drop the hand setting",
    }, context.offset + start).errors);
  }
  // Only the arm's reach reads a margin, an elbow and a recruitment ladder; a
  // leg's reach and a window with no limb would drop them.
  if (
    props.effector.type !== "hand" && props.effector.type !== "held" &&
    (props.margin !== undefined ||
      props.elbow !== undefined ||
      props.recourse !== undefined)
  )
    errors.push(...refuseHumanMotion({
      kind: "parameter",
      axis:
        props.margin !== undefined
          ? "margin"
          : props.elbow !== undefined
            ? "elbow"
            : "recourse",
      value: props.margin ?? props.elbow ?? props.recourse,
      reason: `no arm carries a bearing ${props.effector.type}, so nothing reads its reach margin, elbow or recourse`,
      fix: "bear a hand or a held prop, or drop margin, elbow and recourse",
    }, context.offset + start).errors);
  if (!bearing.success || measured?.success === false || errors.length !== 0)
    return { success: false, value: null, errors, warnings };
  const part: IAutoMovieMotionHumanContactWindow["part"] = bearing.value;
  const load: number | undefined = measured?.value;
  // A held prop's point is carried there by the arm that holds it.
  const arm: AutoMovieHumanSide | null =
    props.effector.type === "hand"
      ? props.effector.side
      : props.effector.type === "held"
        ? part === "leftHand" ? "left" : "right"
        : null;
  const shape: IAutoMovieMotionHumanHand.Shape = props.shape ?? "flat";
  // A pressed hand may turn about its own palm's normal on the surface (the
  // hand's frame, as every freedom's vectors are); a sole is held whole. A
  // pressed palm opposes the target's +Y whatever the target's type (a body
  // place's or a surface's default would align them). A hand aligned to the
  // target's frame keeps the attitude the target states.
  const margin: Pick<IAutoMovieMotionHumanEffectorGoal, "margin"> =
    props.margin === undefined ? {} : { margin: props.margin };
  const goal: IAutoMovieMotionHumanEffectorGoal =
    props.effector.type === "hand"
      ? props.align === "frame"
        ? {
            effector: props.effector,
            target: props.target,
            align: "frame",
            ...margin,
          }
        : {
            effector: props.effector,
            target: props.target,
            align: "contact",
            freedom: {
              type: "slab",
              normal: AutoMovieEngineVector3.normalize(
                prepareOffset(
                  context.body,
                  props.effector.side,
                  "palm",
                  shape,
                )().normal,
              ),
            },
            ...margin,
          }
      : { effector: props.effector, target: props.target, ...margin };
  const reached: ReturnType<typeof AutoMovieMotionHumanReach.arm<Instant>>
    | ReturnType<typeof AutoMovieMotionHumanReach.leg<Instant>>
    | undefined = arm !== null
    ? AutoMovieMotionHumanReach.arm(context, {
        phases: props.phases,
        side: arm,
        // A bearing hand takes its shape (a palm lies flat); a holding
        // hand keeps its grip.
        ...(props.effector.type === "hand" ? { shape } : {}),
        ...(props.elbow === undefined ? {} : { elbow: props.elbow }),
        ...(props.recourse === undefined ? {} : { recourse: props.recourse }),
        stages: [
          {
            type: "goal",
            goal,
            start: props.start,
            ...(props.exact === true ? { touch: true } : {}),
            ...(props.end === undefined ? {} : { end: props.end }),
          },
        ],
        // A hand that lets go goes back to where the act holds it.
        ...(props.end === undefined ? {} : { back: "end" as Instant }),
      })
    : props.effector.type === "foot"
      ? AutoMovieMotionHumanReach.leg(context, {
          phases: props.phases,
          side: props.effector.side,
          stages: [
            {
              type: "goal",
              goal,
              start: props.start,
              ...(props.end === undefined ? {} : { end: props.end }),
            },
          ],
        })
      : undefined;
  warnings.push(...(reached?.warnings ?? []));
  const findings: Pick<IAutoMovieResult<unknown, IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  if (reached?.success === false) return { ...reached, ...findings };
  const site: IAutoMovieMotionFrameTargetSite | null = siteOf(props.target);
  // The bearing writes no channel of its own: its window is held without
  // claiming one, beside the limb's.
  const value: IAutoMovieMotionHumanPreparedPart = joinHumanParts([
    ...(reached === undefined ? [] : [reached.value]),
    prepareHumanPart({
      contacts: [
        {
          part,
          kind: windowKind(props.effector),
          start: start / duration,
          end: end / duration,
          support: supportOf(context, props.target),
          ...(load === undefined ? {} : { load }),
        },
      ],
      claims:
        site === null
          ? []
          : [
              {
                entity: site.entity ?? context.subject,
                site: site.site,
                role: roleOf(props.effector),
                holder: {
                  entity: context.subject,
                  effector: part === "seat" ? "pelvis" : part,
                },
                start: start,
                end: props.end === undefined ? Infinity : end,
              },
            ],
    }),
  ]);
  return { success: true, value, ...findings };
}
