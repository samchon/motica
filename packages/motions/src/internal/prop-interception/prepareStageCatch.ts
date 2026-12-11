import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanCatchObject,
  IAutoMovieMotionHumanPlacedAction,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionPropHold,
  IAutoMovieMotionPropLaunch,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDominance } from "../../authoring/AutoMovieMotionHumanDominance";
import type { IPlaced as IHumanBallPlaced } from "../ballStrike/human-ball/IPlaced";
import { prepareHumanBall } from "../ballStrike/prepareHumanBall";
import { humanContactSeconds } from "../human-contact-windows/humanContactSeconds";
import type { ICatchObjectInterception } from "./ICatchObjectInterception";
import type { IStagedCatchRead } from "./IStagedCatchRead";
import type { IStagedCatchTime } from "./IStagedCatchTime";
import { planCatchObject } from "./catch-object/planCatchObject";
import { stageCatchHands } from "./stageCatchHands";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** The staged plan and the source prop and launch it admitted. */
export function prepareStageCatch(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCatchObject.IStageParams>,
  staged?: IStagedCatchTime,
): IAutoMovieResult<IStagedCatchRead, IAutoMovieMotionError, IAutoMovieMotionHumanActionPlan | null> {
  const {
    ball,
    partner: from,
  }: IAutoMovieMotionHumanCatchObject.IStageParams = context.params;
  const anchor: ReturnType<typeof context.action> = context.action(from);
  if (!anchor.success) return anchor;
  const source: IAutoMovieMotionHumanPlacedAction = anchor.value;
  const launches: readonly IAutoMovieMotionPropLaunch[] =
    source.motion.launches.filter(
      (launch: IAutoMovieMotionPropLaunch): boolean => launch.prop === ball,
    );
  const launch: IAutoMovieMotionPropLaunch | undefined = launches[0];
  if (launches.length !== 1 || launch === undefined)
    return withContactWarnings(refuseHumanMotion({
      kind: "participant",
      axis: "partner",
      value: from,
      reason: `the anchored action must publish one launch of ${ball}`,
      fix: "name the action that releases the ball in from",
    }, context.offset), anchor);

  const subject: ReturnType<typeof readHumanPropBinding> =
    readHumanPropBinding(context, ball);
  if (!subject.success) return withContactWarnings(subject, anchor);
  const reader: IAutoMovieMotionHumanPropReader = subject.value;
  if (
    reader.prop.fixed === true ||
    reader.prop.motion !== undefined ||
    reader.prop.worn !== undefined ||
    reader.prop.body?.drag !== undefined
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "affordance",
      axis: "ball",
      value: ball,
      reason:
        "stageCatch plans the interception of a portable drag-free prop",
      fix: "use a prop whose motion is driven by its launch",
    }, context.offset), anchor);

  const released: number = source.offset + launch.time;
  const specified: number | undefined = staged === undefined
    ? context.params.intercept
    : context.offset + staged.time - released;
  const hands: readonly AutoMovieHumanSide[] = stageCatchHands(
    context.params,
    AutoMovieMotionHumanDominance.hand(context),
  );
  const sphereHands: boolean =
    specified !== undefined &&
    launch.sphere !== undefined &&
    context.params.glove === undefined &&
    context.params.hands !== "one";
  let shape: ReturnType<typeof prepareHumanBall>;
  let interception: ICatchObjectInterception | undefined;
  let approach: IAutoMovieMotionHumanPropReader.IFlightApproach | undefined;
  let pinned: number | undefined;
  if (specified !== undefined) {
    const at: number = staged === undefined ? released + specified : context.offset + staged.time;
    if (specified <= 0 || at <= context.offset)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "intercept",
        value: specified,
        reason:
          "the prop must be on the anchored launch during the placed interception",
        fix: "give positive seconds after release, within the catcher's window",
      }, at), anchor);
    pinned = at;
    const previous: number = at - Math.min((at - released) / 2, 1e-4);
    // The flight as the catch takes it: its declared hands (`catches`),
    // which this plan places, are no obstacle on the way, as the admitted
    // capture's are not.
    const flight: ReturnType<NonNullable<typeof reader.flightApproach>> | undefined =
      reader.flightApproach?.(at, previous);
    if (flight?.success === false) return withContactWarnings(flight, anchor);
    const reading: IAutoMovieMotionHumanPropReader.IFlightApproach | undefined = flight?.value;
    approach = reading;
    if (reading === undefined || reading.launch !== launch)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "partner",
        value: from,
        reason: "the anchored launch must own the prop at interception",
        fix: "place the catch before another grip or launch takes the prop",
      }, at), anchor, flight);
    shape = withContactWarnings(prepareHumanBall(context, reader, "ball", at), flight);
    if (!shape.success) return withContactWarnings(shape, anchor);
    const geometry: IHumanBallPlaced = shape.value.geometry;
    const expected: IAutoMovieVector3 = geometry.read(reading.frame).centre;
    const movement: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      expected,
      geometry.read(reading.before).centre,
    );
    if (AutoMovieEngineVector3.length(movement) <= 0)
      return withContactWarnings(refuseHumanMotion({
        kind: "reach",
        axis: "intercept",
        value: specified,
        reason: "the ball has already come to rest at interception",
        fix: "intercept the ball in motion, or pick it up after it settles",
      }, at), anchor, shape);
    const contact: number = staged?.time ?? at - context.offset;
    interception = {
      contact,
      ...(sphereHands ? { sphereHands: true } : {}),
      ...(staged === undefined ? {} : { staged }),
      speed: AutoMovieEngineVector3.scale(movement, 1 / (at - previous)),
      before: (t: number): IAutoMovieVector3 =>
        t < contact
          ? geometry.read(
              reading.sample(Math.max(released, context.offset + t)),
            ).centre
          : expected,
    };
  } else {
    shape = prepareHumanBall(context, reader, "ball");
    if (!shape.success) return withContactWarnings(shape, anchor);
  }
  const preparedBall: typeof shape.value = shape.value;
  // A staged two-palm fit takes its frame from the carrier at contact.
  const entered: ReturnType<typeof AutoMovieMotionHumanBase.standEntry> = sphereHands
    ? { success: true, value: context.entry.posture }
    : AutoMovieMotionHumanBase.standEntry(context);
  if (!entered.success) return withContactWarnings(entered, anchor, shape);
  const fitted: ReturnType<typeof readHumanValidation<ReturnType<typeof planCatchObject>>> =
    readHumanValidation(
      context,
      (): ReturnType<typeof planCatchObject> =>
        planCatchObject(context, source, preparedBall, entered.value, interception),
      interception?.contact ?? 0,
    );
  if (!fitted.success) return withContactWarnings(fitted, anchor, shape, entered);
  const planned: ReturnType<typeof planCatchObject> =
    withContactWarnings(fitted.value, shape, entered);
  if (!planned.success) return withContactWarnings(planned, anchor);
  const plan: IAutoMovieMotionHumanCatchObject.IPlan = planned.value;
  const contact: number | undefined = humanContactSeconds(plan);
  if (
    contact === undefined ||
    released < source.entryTime ||
    context.offset + contact <= released
  )
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "partner",
      value: from,
      reason:
        "the source action must release the ball before the interception",
      fix: "place the catch after the anchored action's release",
    }, context.offset), anchor, planned);

  const placedAt: number = pinned ?? context.offset + contact;
  const published: ReturnType<NonNullable<typeof reader.flightApproach>> | undefined =
    pinned === undefined ? reader.flightApproach?.(placedAt, placedAt) : undefined;
  if (published?.success === false) return withContactWarnings(published, anchor, planned);
  const approached: IAutoMovieMotionHumanPropReader.IFlightApproach | undefined =
    pinned === undefined ? published?.value : approach;
  const owner: ReturnType<typeof readHumanValidation<IAutoMovieMotionPropLaunch | undefined>> =
    readHumanValidation(context, (): IAutoMovieMotionPropLaunch | undefined =>
      reader.flightApproach === undefined ? reader.launchAt?.(placedAt) : approached?.launch,
    placedAt - context.offset);
  if (!owner.success) return withContactWarnings(owner, anchor, planned, published);
  const active: IAutoMovieMotionPropLaunch | undefined = owner.value;
  if (active !== launch)
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "partner",
      value: from,
      reason: "the anchored launch must own the prop at interception",
      fix: "place the catch before another grip or launch takes the prop",
    }, placedAt), anchor, planned, published);

  // The placed flight and the arm plan must see the same ball at contact.
  // The projectile campaign's parity contract bounds this difference in metres.
  const flightParity: number = 1e-6;
  const expected: ReturnType<typeof readHumanValidation<IAutoMovieVector3>> =
    readHumanValidation(context, (): IAutoMovieVector3 => plan.object(contact), contact);
  if (!expected.success) return withContactWarnings(expected, anchor, planned, published);
  const prepare: number | undefined =
    specified !== undefined &&
    launch.sphere !== undefined &&
    context.params.glove === undefined
      ? plan.events.find((event: IAutoMovieMotionEvent): boolean => event.name === "prepare")?.time
      : undefined;
  // The fitted sphere hands are tangent at contact, so closure checks the
  // palms and every digit at that instant.
  const reception: IAutoMovieMotionPropHold.Reception | undefined =
    sphereHands ? "palms" : undefined;
  const capture: NonNullable<IAutoMovieMotionPropHold["capture"]> = {
    launch,
    ...(pinned === undefined ? {} : { at: pinned }),
    ...(prepare === undefined
      ? {}
      : {
          handContactStart: sphereHands
            ? placedAt
            : context.offset + prepare,
        }),
    ...(reception === undefined ? {} : { reception }),
    matches: (frame: IAutoMovieRigidTransform): boolean =>
      AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(preparedBall.geometry.read(frame).centre, expected.value),
      ) <= flightParity,
  };
  const displayed: ReturnType<typeof readHumanValidation<IAutoMovieRigidTransform>> =
    readHumanValidation(context, (): IAutoMovieRigidTransform => approached?.frame ?? reader.frame(placedAt), placedAt - context.offset);
  if (!displayed.success) return withContactWarnings(displayed, anchor, planned, published);
  if (!capture.matches(displayed.value))
    return withContactWarnings(refuseHumanMotion({
      kind: "reach",
      axis: "ball",
      value: ball,
      reason:
        "the recorded flight misses the catch plan's interception point",
      fix: "align the published launch and the catch on the same unobstructed path",
    }, placedAt, expected.value), anchor, planned, published);

  // The catching hands are this plan's own: name them, so over a
  // carrier the overlay keeps posing a hand that holds the ball instead
  // of handing it to the carrier's carry fit.
  const value: IStagedCatchRead = {
    launch,
    reader,
    plan: {
      ...plan,
      hands: [...(plan.hands ?? []), ...hands],
      holds: [
        ...(plan.holds ?? []),
        ...hands.map(
          (side: AutoMovieHumanSide): IAutoMovieMotionPropHold => ({
            side,
            prop: ball,
            start: contact / plan.end,
            capture,
          }),
        ),
      ],
    },
  };
  return withContactWarnings({ success: true, value }, anchor, planned, published);
}
