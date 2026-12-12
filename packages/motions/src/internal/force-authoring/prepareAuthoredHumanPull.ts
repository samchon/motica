import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieVector3,
} from "@automovie/interface";
import { AutoMovieMotionHumanBalance } from "../../authoring/AutoMovieMotionHumanBalance";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { humanForceExchangeSustained } from "../force-exchange/humanForceExchangeSustained";
import type { IHumanForceExchangeStance } from "../force-exchange/IHumanForceExchangeStance";
import { prepareHumanForceExchangeEdge } from "../force-exchange/prepareHumanForceExchangeEdge";
import { prepareHumanForceExchangePartner } from "../force-exchange/prepareHumanForceExchangePartner";
import { solveHumanForceBreakingLoad } from "./solveHumanForceBreakingLoad";
import { joinHumanParts } from "../part-composition/joinHumanParts";
import { normalizeHumanHorizontalPull } from "./normalizeHumanHorizontalPull";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import type { IPull } from "./prepare-authored-human-pull/IPull";
import type { IUnbalance } from "./prepare-authored-human-pull/IUnbalance";

/** A pull through grips on a partner, with the puller's lean that meets it. */
export function prepareAuthoredHumanPull<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IPull<Instant> | IUnbalance<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const start: number = props.phases.time(props.start);
  const end: number = props.phases.time(props.end);
  if (end <= start)
    return refuseHumanMotion({
      kind: "parameter",
      axis: props.type === "pull" ? "to" : "until",
      value: props.end,
      feasible: {
        kind: "range",
        minimum: start,
        maximum: null,
        unit: "s",
        open: "minimum",
      },
      reason: props.type === "pull" ? `the pull ends at ${end.toFixed(3)} s, not after it starts at ${start.toFixed(3)} s`
        : `the base breaks at ${end.toFixed(3)} s, not after the pull starts at ${start.toFixed(3)} s`,
      fix: props.type === "pull" ? "name an end instant after the start" : "name a break instant after the start",
    }, context.offset + end);
  if (props.type === "pull" && props.force <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "force",
      value: props.force,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: null,
        unit: "N",
        open: "minimum",
      },
      reason: "a pull draws its partner with a positive force",
      fix: "give the pull in newtons, above 0",
    }, context.offset + start);
  const normalized: ReturnType<typeof normalizeHumanHorizontalPull> =
    normalizeHumanHorizontalPull(props.direction, context.offset + start);
  if (!normalized.success) return normalized;
  const direction: IAutoMovieVector3 = normalized.value;
  let force: number;
  if (props.type === "pull") force = props.force;
  else {
    const stance: ReturnType<typeof readHumanValidation<IHumanForceExchangeStance>> =
      readHumanValidation(context, (): IHumanForceExchangeStance => prepareHumanForceExchangePartner(
        context.performer(props.subject),
      )(context.offset + start), start);
    if (!stance.success) return stance;
    const partner: IHumanForceExchangeStance = stance.value;
    const load: ReturnType<typeof solveHumanForceBreakingLoad> = solveHumanForceBreakingLoad({
      mass: partner.model.mass,
      frequency: partner.frequency,
      edge: prepareHumanForceExchangeEdge(partner.centre, partner.base)(direction),
      duration: end - start,
    }, context.offset + start);
    if (!load.success) return load;
    force = load.value;
  }
  const lean: ReturnType<typeof AutoMovieMotionHumanBalance.leanInto<Instant>> =
    AutoMovieMotionHumanBalance.leanInto(context, {
      phases: props.phases,
      force: {
        type: "force",
        newtons: AutoMovieEngineVector3.scale(direction, -force),
        at: props.at,
      },
      start: props.start,
      end: props.end,
    });
  if (!lean.success) return lean;
  return { ...lean, value: joinHumanParts([
    lean.value,
    prepareHumanPart({
      forces: humanForceExchangeSustained({
        subject: props.subject,
        sites: props.sites,
        direction,
        force,
        start,
        end,
      }),
    }),
  ]) };
}
