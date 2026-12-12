import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanOperate,
  IAutoMovieMotionHumanOperateInsert,
  IAutoMovieMotionHumanStrikingHeld,
  IAutoMovieMotionTarget,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanDominance } from "../../../authoring/AutoMovieMotionHumanDominance";
import { readMotionHumanHeld } from "../../compose/motionHumanHeld";
import { readHumanPropBinding } from "../../human-performance-reading/readHumanPropBinding";
import { readStrikingHeldFrame } from "../../striking-held/readStrikingHeldFrame";
import type { IConstants as IOperateInsertRouteConstants } from "./operate-insert-route/IConstants";
import type { IRouted as IOperateInsertRouteRouted } from "./operate-insert-route/IRouted";
import { BREADTH as OPERATE_LONG_INSERT_BREADTH } from "./operate-long-insert/BREADTH";
import { operateLongInsert } from "./operateLongInsert";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Route an operation: an insertion's depth resolved from its socket when not
 * given (`IAutoMovieAffordance.depth`), and planned by `operateLongInsert` when
 * the holding hand grips the tool on its working line (within its half breadth,
 * as a staff is held) and the insertion goes deeper than that grip lies behind
 * the working point, less the half breadth the hand keeps off the mouth, since
 * the hand would otherwise have to enter the bore. A grip off the line (a
 * pistol's) never meets the bore. Any other operation passes through
 * unchanged.
 * Parameter context: The operation's context.
 * Parameter constants: The operation's reach share, stroke pace and aimed width.
 * Returns: The long plan when it applies, and the context with the depth
 * resolved.
 * When an insertion names no depth and its socket
 * declares none.
 */
export function operateInsertRoute(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams>,
  constants: IOperateInsertRouteConstants,
): IAutoMovieResult<IOperateInsertRouteRouted, IAutoMovieMotionError, null> {
  const mechanism: IAutoMovieMotionHumanOperate.IMechanism = context.params.kind;
  if (mechanism.kind !== "insert") return { success: true, value: { context } };
  const into: IAutoMovieMotionTarget = mechanism.into;
  const declared: ReturnType<typeof readHumanPropBinding> | undefined =
    mechanism.depth === undefined && into.kind === "prop" ? readHumanPropBinding(context, into.subject) : undefined;
  if (declared?.success === false) return declared;
  const depth: number | undefined = mechanism.depth ?? (into.kind === "prop"
    ? declared?.value.prop.affordances?.find((a: IAutoMovieAffordance): boolean => a.id === into.point)?.depth
    : undefined);
  if (depth === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "parameter",
      axis: "mechanism.depth",
      value: "absent",
      feasible: null,
      reason: "the insertion names no depth, and its socket declares none",
      fix: "give the depth, or insert into a socket that declares its depth",
    }, context.offset), declared);
  const resolved: IAutoMovieMotionHumanOperateInsert.IMechanism = {
    ...mechanism,
    depth,
  };
  const routed: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanOperate.IParams> =
    { ...context, params: { ...context.params, kind: resolved } };
  const side: AutoMovieHumanSide = AutoMovieMotionHumanDominance.hand(
    context,
    context.params.hand,
  );
  const held: ReturnType<typeof readMotionHumanHeld> = readMotionHumanHeld(routed, side, resolved.prop);
  if (!held.success) return withContactWarnings(held, declared);
  const staged: ReturnType<typeof readStrikingHeldFrame> = readStrikingHeldFrame(held.value, { tip: resolved.tip ?? "tip" }, context.offset);
  if (!staged.success) return withContactWarnings(staged, declared, held);
  const tool: IAutoMovieMotionHumanStrikingHeld.ITool = staged.value;
  // The hand meets the mouth only where it holds the tool on its working
  // line, as a staff is held: a grip that lies off the line by more than
  // the hand's half breadth (a pistol's, under its barrel) stays beside the
  // bore at any depth, so only a grip on the line can be met by it.
  const half: number =
    (OPERATE_LONG_INSERT_BREADTH * context.body.measure.hand) / 2;
  const across: number = AutoMovieEngineVector3.length(
    AutoMovieEngineVector3.subtract(
      tool.tip,
      AutoMovieEngineVector3.scale(
        tool.axis,
        AutoMovieEngineVector3.dot(tool.tip, tool.axis),
      ),
    ),
  );
  if (across > half || depth <= tool.length - half)
    return withContactWarnings({ ...staged, value: { context: routed, inserted: tool } }, declared, held);
  const aimed: ReturnType<ReturnType<typeof context.prepareAim>> = context.prepareAim(into)(context.offset);
  if (!aimed.success) return withContactWarnings(aimed, declared, held, staged);
  return withContactWarnings({
    ...aimed,
    value: {
      context: routed,
      plan: operateLongInsert(routed, {
        mechanism: resolved,
        side,
        tool,
        socket: aimed.value,
        ...constants,
      }),
    },
  }, declared, held, staged);
}
