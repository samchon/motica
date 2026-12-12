import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPour,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { prepareCustodyCarry } from "../custody/custodyCarry";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { humanBaseUnder } from "../partner-contact/humanBaseUnder";
import { UP } from "../reference-frames/UP";
import { readHumanActionPlan } from "./readHumanActionPlan";
import { volumes } from "./pour/volumes";
import { pourLipTrajectory } from "./pourLipTrajectory";
import { prepareHumanPart } from "./prepareHumanPart";
import { prepareHumanPlan } from "./prepareHumanPlan";

/**
 * A stationary-base pour: the held source is brought with its lip above a
 * fixed recipient's mouth, tipped about the lip, held while it flows, righted
 * and carried back. The arm follows the prepared lip trajectory and custody keeps
 * its grip throughout (`AutoMovieMotionHumanCustody.carry`).
 * EPIC-KITCHENS-100 provides observational action context (Damen et al.,
 * 2021, https://arxiv.org/abs/2006.13256). The stage lengths, the tilt and the
 * gap are the author's; the stages share the performance's tempo scale.
 *
 * Events: `approachStart`, `tipStart`, `flowStart` (the decisive instant),
 * `flowEnd` and `retreatStart`; `flowStart` and `flowEnd` bound the transfer
 * that `pour/preparePourLiquid` accounts for.
 */
export function pour(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanPour.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const p: IAutoMovieMotionHumanPour.IParams = context.params;
  const admission: ReturnType<typeof admit> = admit(p, context.tempo ?? 1, context.offset);
  if (admission !== undefined) return admission;
  const baseFailure: ReturnType<typeof standing> = standing(context);
  if (baseFailure !== undefined) return baseFailure;
  const side: AutoMovieHumanSide = p.hand ?? "right";
  const source: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, p.source);
  if (!source.success) return source;
  const invalid: ReturnType<typeof movable> = movable(source.value.prop, context.offset);
  if (invalid !== undefined) return invalid;
  const received: ReturnType<typeof recipient> = recipient(context, p.source, p.target);
  if (!received.success) return received;
  const receiving: IRecipient = received.value;
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "approachStart", length: p.timing.approach },
        { name: "tipStart", length: p.timing.tip },
        { name: "flowStart", length: p.timing.flow },
        { name: "flowEnd", length: p.timing.right },
        { name: "retreatStart", length: p.timing.retreat },
      ],
    });
  if (!timed.success) return withContactWarnings(timed, received);
  const phases: IAutoMovieMotionHumanPhases<string> = timed.value;
  if (phases.end > 10)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "timing",
      value: phases.end,
      feasible: { kind: "range", minimum: null, maximum: 10, unit: "s" },
      reason: `the pour lasts ${phases.end.toFixed(2)} s at this tempo, more than 10 s`,
      fix: "shorten the stages",
    }, context.offset), received, timed);

  // The vessel tips toward its lip: its axis turns by the tilt from vertical
  // toward the lip's horizontal side, as the hand holds it at the entry.
  const spout: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "site", entity: p.source, site: "lip" } },
  )(0);
  if (!spout.success) return withContactWarnings(spout, received, timed);
  const lip: IAutoMovieRigidTransform = spout.value;
  const body: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> = AutoMovieMotionHumanFrame.prepareAt(
    context,
    { target: { type: "root", entity: p.source } },
  )(0);
  if (!body.success) return withContactWarnings(body, received, timed, spout);
  const outward: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    lip.position,
    body.value.position,
  );
  const radial: IAutoMovieVector3 = { x: outward.x, y: 0, z: outward.z };
  if (
    AutoMovieEngineVector3.dot(
      AutoMovieEngineQuaternion.rotateVector(lip.rotation, UP),
      UP,
    ) < UPRIGHT ||
    AutoMovieEngineVector3.length(radial) < 0.005
  )
    return withContactWarnings(vessel(
      context.offset, "source",
      p.source,
      "the held vessel needs an upright axis and a lip off its axis",
    ), received, timed, spout, body);
  const base: IAutoMovieMotionHumanActionPlan = humanBaseUnder(
    context,
    phases.end,
  );
  const held: ReturnType<typeof prepareCustodyCarry> = prepareCustodyCarry(context, {
    phases,
    prop: p.source,
    sides: [side],
    start: "start",
    end: "end",
  });
  const placed: ReturnType<typeof readHumanActionPlan> | undefined =
    context.carrier === undefined ? readHumanActionPlan(base, context) : undefined;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: placed === undefined
      ? prepareHumanPart({})
      : placed.success
        ? { ...placed, value: prepareHumanPlan(placed.value) }
        : { ...placed, value: placed.value === null ? null : prepareHumanPlan(placed.value) },
    decisive: "flowStart",
    parts: held.success
      ? [held, pourLipTrajectory(context, { phases, base, side, lip, outward, receiving })]
      : [held],
  }), received, timed, spout, body);
}

/** The cosine of the 5 degree tolerance for an upright vessel or opening. */
const UPRIGHT: number = Math.cos((5 * Math.PI) / 180);

/**
 * Admit the authored stages, tilt, gap and volumes.
 */
function admit(p: IAutoMovieMotionHumanPour.IParams, tempo: number, filmTime: number): ReturnType<typeof refuseHumanMotion> | undefined {
  const filled: ReturnType<typeof volumes> = volumes(p, filmTime);
  if (!filled.success) return filled;
  const stages: readonly number[] = [
    p.timing.approach,
    p.timing.tip,
    p.timing.flow,
    p.timing.right,
    p.timing.retreat,
  ];
  if (
    stages.some((duration: number): boolean => duration < 0.2 || duration > 3)
  )
    return refuseHumanMotion({
      kind: "parameter",
      axis: "timing",
      value: p.timing,
      feasible: { kind: "range", minimum: 0.2, maximum: 3, unit: "s" },
      reason: "each of the five stages needs 0.2 to 3 seconds",
      fix: "lengthen or shorten the stage out of range",
    }, filmTime);
  const total: number = stages.reduce((sum: number, duration: number): number => sum + duration, 0);
  if (total > 10 || tempo <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "timing",
      value: p.timing,
      feasible: { kind: "range", minimum: null, maximum: 10, unit: "s" },
      reason:
        "the five authored stages need at most 10 seconds and a positive tempo",
      fix: "shorten the stages or give a positive tempo",
    }, filmTime);
  if (p.tilt < 35 || p.tilt > 90)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "tilt",
      value: p.tilt,
      feasible: { kind: "range", minimum: 35, maximum: 90, unit: "degrees" },
      reason: `a ${p.tilt} degree tilt is outside the 35 to 90 degrees a pour tips by`,
      fix: "author a tilt from 35 to 90 degrees",
    }, filmTime);
  if (p.gap < 0.04 || p.gap > 0.18)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "gap",
      value: p.gap,
      feasible: { kind: "range", minimum: 0.04, maximum: 0.18, unit: "m" },
      reason: `a ${p.gap} m lip gap is outside the 0.04 to 0.18 m a pour keeps`,
      fix: "author a lip gap from 0.04 to 0.18 m",
    }, filmTime);
}

/**
 * Refuse an entry that does not stand on both feet.
 */
function standing(context: IAutoMovieMotionHumanActionContext): ReturnType<typeof refuseHumanMotion> | undefined {
  const on = (part: string): boolean =>
    context.entry.supports.some(
      (support: IAutoMovieMotionHumanEntryState.ISupport): boolean =>
        support.part === part && support.support.kind === "ground",
    );
  if (
    context.carrier !== undefined ||
    context.entry.base.kind !== "standing" ||
    !on("leftFoot") ||
    !on("rightFoot")
  )
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: context.entry.base.kind,
      reason: "pouring needs a standing entry with both feet supported",
      fix: "stage the pour after standing with the source in hand",
    }, context.offset);
}

/**
 * Refuse a source that is not a movable rigid vessel with a rim lip.
 */
function movable(source: IAutoMovieMotionHumanProp, filmTime: number): ReturnType<typeof refuseHumanMotion> | undefined {
  if (
    source.fixed === true ||
    source.motion !== undefined ||
    source.point !== undefined ||
    (source.hasArticulations ?? source.articulate !== undefined) ||
    rim(source) === undefined
  )
    return vessel(
      filmTime, "source",
      source.subject,
      "the source needs a rigid rim lip and a movable body",
    );
}

/**
 * The admitted mouth and the reader that can certify its placement.
 */
interface IRecipient {
  reader: IAutoMovieMotionHumanPropReader;
  opening: IAutoMovieRigidTransform;
}

/**
 * Read the opening of a distinct, fixed, rigid vessel with an upright
 * circular mouth 5 to 150 mm in radius. Refuse other recipients.
 */
function recipient(
  context: IAutoMovieMotionHumanActionContext,
  source: string,
  subject: string,
): IAutoMovieResult<IRecipient, IAutoMovieMotionError, null> {
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, subject);
  if (!bound.success) return bound;
  const reader: IAutoMovieMotionHumanPropReader = bound.value;
  const target: IAutoMovieMotionHumanProp = reader.prop;
  const mouth: IAutoMovieAffordance | undefined = target.affordances?.find(
    (site: IAutoMovieAffordance): boolean =>
      site.id === "mouth" && site.kind === "socket" && site.rides === undefined,
  );
  const edge: IAutoMovieAffordance | undefined = rim(target);
  if (
    source === target.subject ||
    target.fixed !== true ||
    target.motion !== undefined ||
    target.worn !== undefined ||
    target.mounted !== undefined ||
    target.point !== undefined ||
    (target.hasArticulations ?? target.articulate !== undefined) ||
    mouth === undefined ||
    edge === undefined
  )
    return vessel(
      context.offset, "target",
      target.subject,
      "the distinct recipient needs a fixed rigid mouth socket and a rim lip",
    );
  const opening: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
    AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "site", entity: subject, site: "mouth" },
    })(0);
  if (!opening.success) return opening;
  const across: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
    edge.frame.translation,
    mouth.frame.translation,
  );
  const radius: number = Math.hypot(across.x, across.z);
  if (
    AutoMovieEngineVector3.dot(
      AutoMovieEngineQuaternion.rotateVector(opening.value.rotation, UP),
      UP,
    ) < UPRIGHT ||
    Math.abs(across.y) > 0.005 ||
    radius < 0.005 ||
    radius > 0.15
  )
    return withContactWarnings(vessel(
      context.offset, "target",
      subject,
      "the recipient needs an upright circular opening with a rim 5 to 150 mm from its mouth centre",
    ), opening);
  return { ...opening, value: { reader, opening: opening.value } };
}

/**
 * The rigid rim lip a vessel declares.
 */
function rim(
  prop: IAutoMovieMotionHumanProp,
): IAutoMovieAffordance | undefined {
  return prop.affordances?.find(
    (site: IAutoMovieAffordance): boolean =>
      site.id === "lip" && site.kind === "ledge" && site.rides === undefined,
  );
}

/**
 * The refusal naming the vessel feature that must change.
 */
function vessel(
  filmTime: number,
  axis: "source" | "target",
  value: string,
  reason: string,
): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "affordance",
    axis,
    value,
    reason,
    fix:
      axis === "source"
        ? "hold an upright rigid vessel by a suitable grip before pouring"
        : "place a fixed upright recipient with a mouth socket and rim lip",
  }, filmTime);
}
