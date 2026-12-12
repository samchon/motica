import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieGripKind,
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanProp,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGraspTargetModel } from "../grasp-target/HumanGraspTarget";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import { prepareHumanGraspHand } from "../grasp-target/prepareHumanGraspHand";
import { prepareOffset as humanHandPrepareOffset } from "../hand-placement/human-hand/prepareOffset";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IHeld as IPrepareInitialPropHoldsHeld } from "./prepare-initial-prop-holds/IHeld";

/**
 * The props a performer holds from the film's start
 * (`IAutoMovieMotionHumanProp.held`), each resolved once through the grasp of
 * its affordance (`HumanGrasp`, the grasp `AutoMovieMotionHumanGrip.at`
 * resolves): the wrist the grasp lays on the affordance, with the prop at its
 * own frame's origin, gives the prop's frame in the hand's grip frame (the
 * grip socket's point with the hand's rotation, the frame a held prop rides),
 * and the digits closed on the prop's solids at that wrist (Miller and Allen
 * 2004's stopping rule, `closeHumanGrip`). Both depend only on where the prop
 * lies in the hand, so neither reads the performer's pose or the second.
 *
 * Refuses with `parameter` (axis `props.<subject>.held`) a held prop that also
 * declares `worn`, `mounted`, `motion`, `fixed: true` or `soft`, or a hand
 * that would hold two props; with `affordance` (axis
 * `props.<subject>.held.site`) an affordance the prop does not declare, and
 * (axis `props.<subject>.shapes`) a prop with no solid for the digits.
 */
export function prepareInitialPropHolds(
  body: IAutoMovieMotionHumanBody,
  performer: string,
  props: Iterable<IAutoMovieMotionHumanProp>,
): IAutoMovieResult<IPrepareInitialPropHoldsHeld[], IAutoMovieMotionError> {
  const out: IPrepareInitialPropHoldsHeld[] = [];
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  let left: IPrepareInitialPropHoldsHeld | undefined;
  let right: IPrepareInitialPropHoldsHeld | undefined;
  for (const prop of props) {
    const held: IAutoMovieMotionHumanProp.IHeld | undefined = prop.held;
    if (held === undefined || held.subject !== performer) continue;
    const fitted: ReturnType<typeof fit> = fit(
      prop,
      held,
      held.side === "left" ? left : right,
    );
    warnings.push(...(fitted.warnings ?? []));
    if (!fitted.success) {
      errors.push(...fitted.errors);
      continue;
    }
    if (held.side === "left") left = fitted.value;
    else right = fitted.value;
    out.push(fitted.value);
  }
  const notices: Pick<IAutoMovieResult<IPrepareInitialPropHoldsHeld[], IAutoMovieMotionError>, "warnings"> =
    warnings.length === 0 ? {} : { warnings };
  return errors.length === 0
    ? { success: true, value: out, ...notices }
    : { success: false, value: out, errors, ...notices };

  function fit(
    prop: IAutoMovieMotionHumanProp,
    held: IAutoMovieMotionHumanProp.IHeld,
    taken: IPrepareInitialPropHoldsHeld | undefined,
  ): IAutoMovieResult<IPrepareInitialPropHoldsHeld, IAutoMovieMotionError, null> {
    const axis: string = `props.${prop.subject}.held`;
    if (
      prop.worn !== undefined ||
      prop.mounted !== undefined ||
      prop.motion !== undefined ||
      prop.fixed === true ||
      prop.soft !== undefined
    )
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value: held,
        reason: `${prop.subject} must be rigid and have one initial placement authority`,
        fix: "use either the held hand or the conflicting prop declaration",
      });
    if (taken !== undefined)
      return refuseHumanMotion({
        kind: "parameter",
        axis,
        value: held.side,
        reason: `${performer}'s ${held.side} hand already holds ${taken.prop} from the film's start`,
        fix: "hold each prop in its own hand",
      });
    const affordance: IAutoMovieAffordance | undefined = prop.affordances?.find(
      (a: IAutoMovieAffordance): boolean => a.id === held.site,
    );
    if (affordance === undefined)
      return refuseHumanMotion({
        kind: "affordance",
        axis: `${axis}.site`,
        value: held.site,
        feasible: {
          kind: "alternatives",
          values: (prop.affordances ?? []).map(
            (a: IAutoMovieAffordance): string => a.id,
          ),
        },
        reason: `${prop.subject} declares no affordance named ${held.site}`,
        fix: "name an affordance the prop declares",
      });
    if (prop.shapes === undefined || prop.shapes.length === 0)
      return refuseHumanMotion({
        kind: "affordance",
        axis: `props.${prop.subject}.shapes`,
        value: prop.subject,
        reason: "the held prop has no solid for the digits to close on",
        fix: "give the prop its physical shapes",
      });
    // The grasp with the prop at its own frame's origin: the wrist is then
    // the hand in the prop's frame.
    const model: ReturnType<typeof prepareHumanGraspTargetModel> = prepareHumanGraspTargetModel(
      prop,
      affordance,
      0,
    );
    if (!model.success) return model;
    const target: IAutoMovieMotionHumanGrasp.ITarget = model.value.at(ORIGIN);
    const wrist: IAutoMovieMotionHumanHand.IWrist = prepareHumanGraspHand(
      body,
      held.side,
    )(target);
    const grip: AutoMovieGripKind = held.grip ?? target.grip;
    const closed: IAutoMovieMotionHumanGrip.ICloseResult = prepareCloseHumanGrip(
      body,
      held.side,
      grip,
    )(wrist, target.colliders);
    const socket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      wrist.point,
      AutoMovieEngineQuaternion.rotateVector(
        wrist.rotation,
        humanHandPrepareOffset(body, held.side, "grip")().point,
      ),
    );
    const inverse: IAutoMovieQuaternion = AutoMovieEngineQuaternion.inverse(
      wrist.rotation,
    );
    const value: IPrepareInitialPropHoldsHeld = {
      prop: prop.subject,
      side: held.side,
      site: held.site,
      grip,
      axialRoll: grip === "power" && affordance.symmetry === "round",
      fingers: closed.joints,
      shapes: prop.shapes,
      offset: {
        position: AutoMovieEngineQuaternion.rotateVector(
          inverse,
          AutoMovieEngineVector3.scale(socket, -1),
        ),
        rotation: AutoMovieEngineQuaternion.normalize(inverse),
      },
    };
    return { ...model, value };
  }
}
