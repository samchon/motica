import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionContactFreedom,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanGrip,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanVariation,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareCloseHumanGrip } from "../grasp-target/prepareCloseHumanGrip";
import type { IHumanGripChoiceChosen } from "../grasp/IHumanGripChoiceChosen";
import type { IHumanGripChoiceProps } from "../grasp/IHumanGripChoiceProps";
import { alongGrip } from "../grasp/alongGrip";
import { atGripPoint } from "../grasp/atGripPoint";
import { gripSlide } from "../grasp/gripSlide";
import { prepareHumanGripChoice } from "../grasp/motionHumanGripChoice";
import { prepareOpenHandPreshape } from "../grasp/prepareOpenHandPreshape";
import type { IGrasp } from "./IGrasp";
import type { IHeldGrasp } from "./IHeldGrasp";
import type { IPreparedSupportingGrip } from "./IPreparedSupportingGrip";
import { apertureMargin } from "./apertureMargin";
import { calibrateGripCapsule } from "./calibrateGripCapsule";
import { preparePlacements } from "./preparePlacements";
import { prepareSupportingGrip } from "./prepareSupportingGrip";
import { readGripSocket } from "./readGripSocket";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * A grasp of a prop's affordance, read at the closing second: the wrist the grasp
 * takes there (`prepareAt`), carried into the site's frame as the grip socket's frame,
 * so the arm's goal rides the site rigidly; the freedom the affordance leaves,
 * or the author's, its slide moved with `along`; the preshape opened to the
 * peak aperture for the grasped width from the closed fingers.
 */
export function prepareAffordance<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanGrip.IOn<Instant>,
  reader: IAutoMovieMotionHumanPropReader,
  start: number,
  take: boolean,
  t: number,
): IAutoMovieResult<IGrasp, IAutoMovieMotionError, null> {
  const prop: string = reader.prop.subject;
  const declared: IAutoMovieAffordance | undefined = (
    reader.prop.affordances ?? []
  ).find((a: IAutoMovieAffordance): boolean => a.id === props.target.site);
  if (declared === undefined)
    return humanValidationFailure(context, [{
      kind: "reach",
      axis: "affordance",
      value: props.target.site,
      feasible: {
        kind: "alternatives",
        values: (reader.prop.affordances ?? []).map(
          (a: IAutoMovieAffordance): string => a.id,
        ),
      },
      reason: `the prop ${prop} declares no affordance ${props.target.site}`,
      fix: "name an affordance the prop declares",
    }], t);
  const support: ReturnType<typeof prepareSupportingGrip> | undefined = take
    ? undefined
    : prepareSupportingGrip(context, props.side, reader, declared);
  if (support?.success === false) return support;
  const supporting: IPreparedSupportingGrip | undefined = support?.value;
  // The grasp the arm reaches best among those the affordance's shape (and
  // a later use) admits (`motionHumanGripChoice`), so the hand's attitude on
  // the site is one the wrist can hold, at the closure and at every fixed
  // place a later stage lays the prop on.
  const placements: ReturnType<typeof preparePlacements> =
    preparePlacements(context, props, prop);
  // The preshape's safety margin at the performer's skill: a novice opens
  // wider. The closure and its refusal do not read it.
  const margin: IAutoMovieMotionHumanVariation.IQuantified =
    AutoMovieMotionHumanVariation.quantity(context, {
      range: apertureMargin(),
    });
  const siteFrame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, { target: props.target });
  const propFrame: ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt> =
    AutoMovieMotionHumanFrame.prepareAt(context, {
      target: { type: "root", entity: prop },
    });
  const placedAlong: ReturnType<typeof alongGrip> | undefined =
    props.along === undefined
      ? undefined
      : alongGrip(
          context,
          props,
          declared,
          supporting === undefined ? siteFrame : (time: number): ReturnType<typeof siteFrame> => {
            const read: ReturnType<typeof supporting.fit> = supporting.fit(time);
            return read.success ? { ...read, value: read.value.site } : read;
          },
          start,
          props.along,
        );
  if (placedAlong?.success === false)
    return support?.warnings === undefined ? placedAlong : { ...placedAlong, warnings: [...support.warnings, ...(placedAlong.warnings ?? [])] };
  const shift: number = placedAlong?.value ?? 0;
  // The hand arrives along the grasp's approach, its last stretch straight
  // along it (the `place.setback` default), so the open digits come onto the
  // part from the side the grasp closes on and never sweep through it; the
  // approach is carried into the grip socket's frame the goal is laid in.
  const setback: IAutoMovieMotionHumanDefault.INumbered =
    AutoMovieMotionHumanDefaults.number(context, { key: "place.setback" });
  const preshape: ReturnType<typeof prepareOpenHandPreshape> =
    prepareOpenHandPreshape(context.body, props.side);
  const fitting: ReturnType<IPreparedSupportingGrip["fit"]> | undefined = supporting?.fit(t);
  if (fitting?.success === false) return withContactWarnings(fitting, support, placedAlong);
  const fitted: NonNullable<ReturnType<IPreparedSupportingGrip["fit"]>["value"]> | undefined = fitting?.value;
  const placed: IAutoMovieMotionHumanPropReader = fitted?.reader ?? reader;
  const view: IAutoMovieMotionHumanActionContext = fitted === undefined
    ? context
    : {
        ...context,
        prop: (subject: string): IAutoMovieMotionHumanPropReader =>
          subject === prop ? placed : context.prop(subject),
      };
  const choosing: IAutoMovieMotionHumanActionContext = shift === 0
    ? view
    : atGripPoint(view, placed, declared, shift);
  const carried: ReturnType<typeof placements> = placements(t);
  if (!carried.success) return withContactWarnings(carried, support, placedAlong, fitting);
  const rides: IAutoMovieRigidTransform[] = carried.value;
  const options: IHumanGripChoiceProps = {
    prop,
    site: props.target.site,
    side: props.side,
    ...(props.grip === undefined ? {} : { grip: props.grip }),
    ...(props.use === undefined ? {} : { use: props.use }),
    ...(fitted === undefined ? {} : { posture: fitted.posture }),
    time: t,
    ...(rides.length === 0 ? {} : { rides }),
  };
  const choice: ReturnType<typeof prepareHumanGripChoice> = prepareHumanGripChoice(
    choosing,
    options,
  );
  const warnings: IAutoMovieMotionError[] = [...(support?.warnings ?? []), ...(placedAlong?.warnings ?? []), ...(fitting?.warnings ?? []), ...(carried.warnings ?? []), ...(choice.warnings ?? [])];
  if (!choice.success) return { ...choice, warnings };
  let chosen: IHumanGripChoiceChosen = choice.value;
  const close: ReturnType<typeof prepareCloseHumanGrip> = prepareCloseHumanGrip(context.body, props.side, chosen.grip);
  let closure: IAutoMovieMotionHumanGrip.ICloseResult =
    close(chosen.wrist, chosen.colliders);
  const calibrated: ReturnType<typeof calibrateGripCapsule> = calibrateGripCapsule(
    view,
    placed,
    declared,
    shift,
    options,
    chosen,
    closure,
    close,
  );
  warnings.push(...(calibrated.warnings ?? []));
  if (!calibrated.success) return { ...calibrated, warnings };
  if (calibrated.value !== undefined) {
    chosen = calibrated.value.chosen;
    closure = calibrated.value.closure;
  }
  const inside: [string, number] | undefined = Object.entries(
    closure.gaps,
  ).find(([digit, gap]: [string, number | undefined]): boolean =>
    (props.digits?.close === undefined ||
      props.digits.close.includes(digit as IAutoMovieMotionHumanGrip.Digit)) &&
    (gap ?? 0) < 0) as
    | [string, number]
    | undefined;
  if (inside !== undefined)
    return { ...humanValidationFailure(context, [{
      kind: "reach",
      axis: "affordance",
      value: props.target.site,
      feasible: null,
      reason: `the ${inside[0]} would close ${(-inside[1] * 1000).toFixed(1)} mm inside the part`,
      fix: "choose another grip kind or affordance",
    }], t, chosen.wrist.point), warnings };
  const held: IHeldGrasp = {
    point: chosen.wrist.point,
    rotation: chosen.wrist.rotation,
    joints: closure.joints,
    aperture: chosen.aperture,
    freedom: chosen.freedom,
  };
  const rotation: IAutoMovieQuaternion = held.rotation;
  const rest: ReturnType<typeof readGripSocket> = readGripSocket(context.body, props.side);
  const socket: IAutoMovieRigidTransform = {
    position: AutoMovieEngineVector3.add(
      held.point,
      AutoMovieEngineQuaternion.rotateVector(rotation, rest.point),
    ),
    rotation: AutoMovieEngineQuaternion.normalize(
      AutoMovieEngineQuaternion.multiply(rotation, rest.aligned),
    ),
  };
  const located: ReturnType<typeof siteFrame> = fitted === undefined ? siteFrame(t) : { success: true, value: fitted.site };
  if (!located.success) return withContactWarnings(located, { warnings });
  warnings.push(...(located.warnings ?? []));
  const root: ReturnType<typeof propFrame> = fitted === undefined ? propFrame(t) : { success: true, value: fitted.frame };
  if (!root.success) return withContactWarnings(root, { warnings });
  warnings.push(...(root.warnings ?? []));
  const site: IAutoMovieRigidTransform = located.value;
  const offset: IAutoMovieRigidTransform =
    AutoMovieEngineRigidTransform.prepareRelative(site)(socket);
  const freedom: IAutoMovieMotionContactFreedom | undefined =
    gripSlide(props.freedom ?? held.freedom, shift, rotation, site);
  const axialRoll: boolean | undefined = take
    ? freedom?.type === "cylinder" &&
      held.freedom?.type === "cylinder" &&
      Math.abs(
        AutoMovieEngineVector3.dot(
          AutoMovieEngineVector3.normalize(freedom.axis),
          held.freedom.axis,
        ),
      ) >= Math.cos((AutoMovieEngineRomTolerance * Math.PI) / 180)
    : undefined;
  const value: IGrasp = {
    side: props.side,
    kind: chosen.grip,
    ...(chosen.fixedWrist === undefined ? {} : { fixedWrist: chosen.fixedWrist }),
    aperture: held.aperture,
    ...(axialRoll === undefined ? {} : { axialRoll }),
    goal: {
      effector: { type: "hand", side: props.side, surface: "grip" },
      target: {
        type: "offset",
        of: supporting?.target ?? props.target,
        transform: offset,
      },
      align: "frame",
      ...(supporting === undefined ? {} : { track: "live" }),
      approach: AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.inverse(socket.rotation),
        chosen.approach,
      ),
      setback: setback.value,
      ...(freedom === undefined ? {} : { freedom }),
    },
    defaults: [setback.use],
    hand: rotation,
    socket: AutoMovieEngineRigidTransform.prepareCompose(site)(offset),
    prop: root.value,
    open: preshape(held.joints, held.aperture, margin.value).joints,
    fingers: held.joints,
    colliders: chosen.colliders,
    variations: [margin.use],
  };
  return { success: true, value, ...(warnings.length === 0 ? {} : { warnings }) };
}
