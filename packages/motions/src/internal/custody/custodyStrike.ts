import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCustody,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanProp,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropLaunch,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { admitCustodySphereContact } from "../prop-custody/admitCustodySphereContact";
import { prepareCustodyImpactFrame } from "../prop-custody/prepareCustodyImpactFrame";
import { prepareCustodyStrikeRebound } from "../prop-custody/prepareCustodyStrikeRebound";
import { admitTargetFlight } from "./admitTargetFlight";
import { launchAimPoint } from "./launchAimPoint";
import { prepareAimed } from "./prepareAimed";
import { sphered } from "./sphered";

/**
 * Send a loose prop from its displayed frame at the impact instant.
 */
export function custodyStrike<Instant extends string>(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanCustody.IStrike<Instant>,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedPart, IAutoMovieMotionError, null> {
  const { aim }: IAutoMovieMotionHumanCustody.IStrike<Instant> = props;
  const flight: ReturnType<typeof admitTargetFlight> | undefined =
    aim.type === "deflect" ? undefined : admitTargetFlight(aim);
  if (flight?.success === false) return flight;
  const warnings: IAutoMovieMotionError[] = [...(flight?.warnings ?? [])];
  function decline(
    failure: IAutoMovieResult.IFailure<null, IAutoMovieMotionError>,
  ): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return warnings.length === 0
      ? failure
      : { ...failure, warnings: [...warnings, ...(failure.warnings ?? [])] };
  }
  const time: number = props.phases.time(props.time);
  const filmTime: number = context.offset + time;
  const binding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, props.prop, time);
  if (!binding.success) return decline(binding);
  const reader: IAutoMovieMotionHumanPropReader = binding.value;
  const prop: IAutoMovieMotionHumanProp = reader.prop;
  const held: boolean = reader.holderAt === undefined
    ? prop.held !== undefined ||
      context.entry.holds.left === props.prop ||
      context.entry.holds.right === props.prop
    : reader.holderAt(filmTime) !== undefined;
  if (
    prop.fixed === true ||
    held ||
    (reader.wearerAt === undefined ? prop.worn : reader.wearerAt(filmTime)) !==
      undefined ||
    (reader.mountAt === undefined ? prop.mounted : reader.mountAt(filmTime)) !==
      undefined
  )
    return decline(refuseHumanMotion({
      kind: "affordance",
      axis: "prop",
      value: props.prop,
      reason: `${props.prop} is fixed or carried at the impact`,
      fix: "strike a loose prop",
    }, filmTime));
  if (prop.body?.drag !== undefined && aim.type !== "velocity" && aim.type !== "deflect")
    return decline(refuseHumanMotion({
      kind: "affordance",
      axis: "aim",
      value: aim.type,
      reason: "a target or angle strike needs a drag-free prop",
      fix: "give the strike's initial velocity",
    }, filmTime));
  const sphere: IAutoMovieMotionPropLaunch.ISphere | undefined = sphered(prop);
  if (props.contact === "sphere" && sphere === undefined)
    return decline(refuseHumanMotion({
      kind: "affordance",
      axis: "contact",
      value: props.prop,
      reason: "the struck prop needs a single portable sphere collider",
      fix: "strike a loose ball with one spherical collider",
    }, filmTime));
  const deflection: ReturnType<typeof prepareCustodyStrikeRebound> | undefined =
    aim.type === "deflect"
      ? prepareCustodyStrikeRebound(context, reader, props.effector, aim, time, props.hand)
      : undefined;
  if (deflection?.success === false) return decline(deflection);
  warnings.push(...(deflection?.warnings ?? []));
  const rebound: NonNullable<NonNullable<typeof deflection>["value"]> | undefined = deflection?.value;
  const frame: IAutoMovieRigidTransform = rebound?.frame ?? reader.frame(filmTime);
  const measured: ReturnType<typeof prepareCustodyImpactFrame> | undefined =
    props.contact === "sphere" && sphere !== undefined && rebound === undefined
      ? prepareCustodyImpactFrame(context, props.effector, time, props.hand)
      : undefined;
  if (measured?.success === false) return decline(measured);
  warnings.push(...(measured?.warnings ?? []));
  const tangent: ReturnType<typeof admitCustodySphereContact> | undefined =
    props.contact === "sphere" && sphere !== undefined
      ? admitCustodySphereContact(
          context,
          frame,
          rebound?.impact ?? measured!.value,
          sphere,
          filmTime,
        )
      : undefined;
  if (tangent?.success === false) return decline(tangent);
  warnings.push(...(tangent?.warnings ?? []));
  const contact: IAutoMovieMotionHumanDefault.IUse | undefined = tangent?.value;
  const aimed: ReturnType<ReturnType<typeof prepareAimed>> | undefined =
    aim.type === "deflect" ? undefined : prepareAimed(context, aim)(
      time,
      launchAimPoint(frame, sphere, aim.type),
    );
  if (aimed?.success === false) return decline(aimed);
  warnings.push(...(aimed?.warnings ?? []));
  const velocity: IAutoMovieVector3 = aimed?.value.velocity ?? rebound!.velocity;
  const value: IAutoMovieMotionHumanPreparedPart = prepareHumanPart({
    ...(contact === undefined ? {} : { defaults: [contact] }),
    events: props.phases.events().some((event) => event.name === props.time)
      ? []
      : [{ name: props.time, time }],
    launches: [
      {
        prop: props.prop,
        time,
        point: frame.position,
        rotation: frame.rotation,
        velocity,
        ...(sphere === undefined ? {} : { sphere }),
      },
    ],
  });
  return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
}
