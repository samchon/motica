import { AutoMovieEngineBoneIndex, AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffectorGoal,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanRelayPass,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanReach } from "../../authoring/AutoMovieMotionHumanReach";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * The upsweep's palm attitude in the runner's root frame: the palm's outward
 * normal (`+Y`) turned to face back (`-Z`) and its fingers (`+Z`) down (`-Y`),
 * a half turn about `(0, 1, -1) / sqrt 2` (the upsweep hand of the coaching
 * texts: palm back, fingers down).
 */
const UPSWEEP = { x: 0, y: Math.SQRT1_2, z: -Math.SQRT1_2, w: 0 } as const;

/**
 * Prepare one role of a relay baton pass over the run that carries it.
 *
 * Both roles name the same film second `time`. The passing arm leaves the
 * run's swing over its transport time to the pass goal (`Variation.transport`
 * on the hand's measured travel), meets it at `time`, holds the hand-over hold
 * (`handover.hold`) and returns to the swing over the same transport. The
 * outgoing palm is the authored `palm` from the pelvis along the runner's root
 * frame (the rig origin's frame, its origin moved to where the pelvis stands
 * over it at rest), held open in the upsweep attitude; the incoming fist
 * meets the partner's displayed palm, read live, exactly at `time`. Only the
 * passing arm is claimed, so the run keeps the legs, the trunk and the other
 * arm.
 *
 * @param context The overlaid occurrence, with the role, partner, second,
 *   palm, hand and zone bound.
 * @returns The prepared pass with `pass` decisive.
 *   Findings include `parameter` on `baton` and `end` (a
 *   worn baton has no public command yet), on `palm` when the outgoing role
 *   gives none, on `time` when the pass falls before the arm can reach it
 *   from the action's start, and on `zone` when the runner's root at `time`
 *   lies outside the takeover zone; the reach's refusals.
 */
export function prepareRelayPass(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRelayPass.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const params: IAutoMovieMotionHumanRelayPass.IParams = context.params;
  for (const axis of ["baton", "end"] as const)
    if (params[axis] !== undefined)
      return humanValidationFailure(context, [{
        kind: "parameter",
        axis,
        value: params[axis],
        reason:
          "a worn baton needs a public command that puts a worn prop on the outgoing hand at an instant, which does not exist yet",
        fix: "mime the pass: leave `baton` and `end` absent",
      }]);
  const side: AutoMovieHumanSide = params.hand ?? "right";
  const partnerSide: AutoMovieHumanSide = params.partnerHand ?? side;
  const at: number = params.time - context.offset;
  const outgoing: boolean = params.role === "outgoing";
  if (outgoing && params.palm === undefined)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "palm",
      value: params.palm,
      reason:
        "no measured study places the outgoing runner's open palm, so the author must",
      fix: "give the palm's centre from the pelvis along the runner's root frame, metres",
    }]);
  const target: IAutoMovieMotionFrameTarget = outgoing
    ? {
        type: "offset",
        of: { type: "root" },
        transform: {
          position: AutoMovieEngineVector3.add(
            context.body.rest[AutoMovieEngineBoneIndex.hips]!,
            params.palm!,
          ),
          rotation: UPSWEEP,
        },
      }
    : {
        type: "site",
        entity: params.partner,
        site: partnerSide === "left" ? "palmLeft" : "palmRight",
      };
  const goal: IAutoMovieMotionHumanEffectorGoal = outgoing
    ? {
        effector: { type: "hand", side, surface: "palm" },
        target,
        align: "frame",
      }
    : {
        effector: { type: "hand", side, surface: "fist" },
        target,
        align: "contact",
        track: "live",
      };
  // The hand's straight travel from where the run holds it at the pass to the
  // pass goal, and the free movement's time over it at the runner's skill.
  const measured: ReturnType<ReturnType<typeof AutoMovieMotionHumanReach.prepareMeasure>> = AutoMovieMotionHumanReach.prepareMeasure(context, {
    limb: `${side}Arm`,
    side,
    target,
    effector: goal.effector,
  })(Math.max(at, 0));
  if (!measured.success) return measured;
  const travel: number = measured.value.travel;
  const transported: ReturnType<typeof AutoMovieMotionHumanVariation.transport> = AutoMovieMotionHumanVariation.transport(context, {
    distance: travel,
    target: 0,
  });
  if (!transported.success) return { ...transported, ...notices() };
  const reach: number = transported.value.duration;
  if (at < reach)
    return { ...humanValidationFailure(context, [{
      kind: "parameter",
      axis: "time",
      value: params.time,
      feasible: {
        kind: "range",
        minimum: context.offset + reach,
        maximum: null,
        unit: "s",
      },
      reason: `the pass at ${params.time.toFixed(3)} s leaves the arm ${Math.max(at, 0).toFixed(3)} s from the run's start, less than its ${reach.toFixed(3)} s reach`,
      fix: "pass later in the run, or start the run earlier",
    }], at), ...notices() };
  const zone: ReturnType<typeof checkZone> | undefined = params.zone === undefined ? undefined : checkZone(context, params.zone, at);
  if (zone?.success === false) return { ...zone, ...notices(zone) };
  const hold: number = AutoMovieMotionHumanDefaults.number(context, {
    key: "handover.hold",
  }).value;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"run" | "reach" | "pass" | "back">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "run", length: at - reach, fixed: true, event: false },
      { name: "reach", length: { type: "at", time: at } },
      { name: "pass", length: hold, still: true, fixed: true },
      { name: "back", length: { type: "transport", reach: travel } },
    ],
  });
  if (!timed.success) return { ...timed, ...notices(zone, timed) };
  const phases: IAutoMovieMotionHumanPhases<"start" | "run" | "reach" | "pass" | "back" | "end"> = timed.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "relayPass",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    decisive: "pass",
    ...(context.carrier === undefined ? {} : { overlay: true }),
    parts: [
      AutoMovieMotionHumanReach.arm(context, {
        phases,
        side,
        // The carrier owns the root, trunk and legs. An unreachable handover
        // must be repaired at the passing mark or time.
        ...(context.carrier === undefined ? {} : { recourse: [] }),
        // The incoming hand meets the displayed palm exactly at the pass.
        stages: [
          {
            type: "goal",
            goal,
            start: "pass",
            end: "back",
            ...(outgoing ? {} : { touch: true as const }),
          },
        ],
        start: "reach",
        back: "end",
        shape: outgoing ? "flat" : "fist",
      }),
    ],
  });
  return { ...prepared, ...notices(zone, timed, prepared) };

  function notices(
    ...results: readonly (Pick<ReturnType<typeof prepareRelayPass>, "warnings"> | undefined)[]
  ): Pick<ReturnType<typeof prepareRelayPass>, "warnings"> {
    const warnings: readonly IAutoMovieMotionError[] = [
      ...(measured.warnings ?? []),
      ...(transported.warnings ?? []),
      ...results.flatMap((result: Pick<ReturnType<typeof prepareRelayPass>, "warnings"> | undefined): readonly IAutoMovieMotionError[] => result?.warnings ?? []),
    ];
    return warnings.length === 0 ? {} : { warnings };
  }
}

/**
 * Refuse a pass whose runner's floor point at the pass lies outside the
 * takeover zone's length along the lane.
 */
function checkZone(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanRelayPass.IParams>,
  zone: IAutoMovieMotionHumanRelayPass.IZone,
  at: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const root: IAutoMovieVector3 | undefined =
    context.carrier?.frame(at).transform.position;
  if (root === undefined) return { success: true, value: undefined };
  const lane: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(zone.to, zone.from);
  const along: number =
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(root, zone.from),
      lane,
    ) / AutoMovieEngineVector3.dot(lane, lane);
  if (along < 0 || along > 1)
    return humanValidationFailure(context, [{
      kind: "parameter",
      axis: "zone",
      value: zone,
      reason: `${context.subject} is ${(along * 100).toFixed(0)} % along the takeover zone at the pass, outside it`,
      fix: "pass at a second the runs put both runners inside the zone",
    }], at, root);
  return { success: true, value: undefined };
}
