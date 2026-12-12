import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanContactWindowPropSupport,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanRopeDescend,
  IAutoMovieResolvedBones,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanFrame } from "../../authoring/AutoMovieMotionHumanFrame";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { prepareHumanPart } from "../action-preparation/prepareHumanPart";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareBaseEntryGrip } from "../grasp/prepareBaseEntryGrip";
import { standQuietKey } from "../locomotion/standQuietKey";
import { SIDES } from "../reference-frames/SIDES";
import { UP } from "../reference-frames/UP";
import type { IClock as IRopeHoldsClock } from "./rope-holds/IClock";
import type { IOn as IRopeHoldsOn } from "./rope-holds/IOn";
import type { IStep as IRopeHoldsStep } from "./rope-holds/IStep";
import { clock as ropeHoldsClock } from "./rope-holds/clock";
import { on as ropeHoldsOn } from "./rope-holds/on";
import type { ILine as IRopeLineLine } from "./rope-line/ILine";
import { prepareAtHeight } from "./rope-line/prepareAtHeight";
import { read as ropeLineRead } from "./rope-line/read";
import { refusal as ropeLineRefusal } from "./rope-line/refusal";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Land from a near-floor rope lock without changing the entered braking station. */
export function prepareRopeRappel(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRopeDescend,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["hanging"]);
  if (!entered.success) return entered;

  const { rope, line: site } = props;
  const stagedProp: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, rope);
  if (!stagedProp.success) return stagedProp;
  const reader: ReturnType<IAutoMovieMotionHumanActionContext["prop"]> = stagedProp.value;
  const line: ReturnType<typeof ropeLineRead> = ropeLineRead({ ...context, prop: () => reader }, rope, site);
  if (!line.success) return line;
  const bar: IRopeLineLine = line.value;
  const upright: number = Math.cos(
    AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * AutoMovieEngineQuaternion.DEG2RAD,
  );
  if (reader.prop.fixed !== true || reader.prop.soft !== undefined || bar.axis.y < upright)
    return ropeLineRefusal("line", site, "the rappel needs a fixed upright bar", context.offset);

  const brakingRead: ReturnType<typeof prepareBaseEntryGrip> = prepareBaseEntryGrip(
    context,
  );
  const brakes: AutoMovieHumanSide[] = SIDES.filter((side): boolean =>
    brakingRead(side, onLine),
  );
  if (brakes.length !== 1)
    return refuseHumanMotion({
      kind: "base",
      axis: "hand",
      value: brakes,
      reason: "the descent starts on one braking grip on the named rope",
      fix: "enter holding this line with one hand and both feet locked",
    }, context.offset);
  const side: AutoMovieHumanSide = brakes[0]!;
  const free: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, {
    side: side === "left" ? "right" : "left",
    axis: "hand",
  });
  if (!free.success) return free;
  for (const foot of SIDES) {
    const lock: IAutoMovieMotionHumanEntryState.ISupport | null =
      AutoMovieMotionHumanEntry.support(context, `${foot}Foot`);
    if (lock?.support.kind !== "prop" || !onLine(lock.support))
      return refuseHumanMotion({
        kind: "base",
        axis: "feet",
        value: foot,
        reason: "both feet must bear on the named rope at entry",
        fix: "enter with both sides of the foot lock placed",
      }, context.offset);
  }

  const { body, entry } = context;
  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(entry.pose);
  const grip: IAutoMovieVector3 = AutoMovieMotionHumanObject.prepareGrip(body, { side })(
    bones,
  ).position;
  const points: readonly [IAutoMovieVector3, IAutoMovieVector3] = [
    bones[AutoMovieEngineBoneIndex.leftToes]!.worldPosition,
    bones[AutoMovieEngineBoneIndex.rightToes]!.worldPosition,
  ];
  const midpoint: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(points[0], points[1])(
    0.5,
  );
  const atHeight: ReturnType<typeof prepareAtHeight> = prepareAtHeight(bar);
  const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
  if ([grip, midpoint].some((point): boolean => AutoMovieEngineVector3.distance(point, atHeight(point.y)) > tolerance))
    return ropeLineRefusal("line", site, "the displayed grip or foot lock misses this line", context.offset);

  const beat: IAutoMovieMotionHumanDefault.INumbered = AutoMovieMotionHumanDefaults.number(
    context,
    { key: "rope.beat" },
  );
  const step: IAutoMovieMotionHumanDefault.INumbered = AutoMovieMotionHumanDefaults.number(
    context,
    { key: "rope.step" },
  );
  const defaultSpeed: IAutoMovieMotionHumanDefault.INumbered | undefined = props.speed === undefined
    ? AutoMovieMotionHumanDefaults.number(context, { key: "rope.descent" })
    : undefined;
  const measured: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "speed",
    props.speed ?? defaultSpeed!.value,
    { kind: "range", minimum: 0, maximum: null, unit: "m/s", open: "minimum" },
  );
  if (!measured.success) return humanValidationFailure(context, measured.errors);
  const speed: number = measured.value;
  const reach: number = step.value * (body.measure.upperArm + body.measure.forearm);
  const held: ReturnType<typeof ropeHoldsOn> = ropeHoldsOn(context, rope, site);
  if (!held.success) return held;
  const holder: IRopeHoldsOn = held.value;
  const framed: ReturnType<typeof AutoMovieMotionHumanFrame.bar> = AutoMovieMotionHumanFrame.bar(context, {
    target: { type: "site", entity: rope, site },
    time: 0,
  });
  if (!framed.success) return withContactWarnings(framed, held);
  const frame: typeof framed.value = framed.value;
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    frame.rotation,
    UP,
  );
  const brake: IAutoMovieMotionHumanBase.IHold = {
    effector: { type: "hand", side },
    target: holder.at(grip, normal),
  };
  const left: IAutoMovieMotionHumanBase.IHold = lock("left", points[0]);
  const right: IAutoMovieMotionHumanBase.IHold = lock("right", points[1]);
  const landedLeft: ReturnType<typeof landing> = landing("left", points[0]);
  if (!landedLeft.success) return withContactWarnings(landedLeft, held, framed);
  const landedRight: ReturnType<typeof landing> = landing("right", points[1]);
  if (!landedRight.success) return withContactWarnings(landedRight, held, framed, landedLeft);
  const landLeft: ILanding = landedLeft.value;
  const landRight: ILanding = landedRight.value;
  const floor: IAutoMovieMotionHumanBase.IHold[] = [
    landLeft.hold,
    landRight.hold,
  ];
  const steps: IRopeHoldsStep[] = [
    {
      stance: { time: "lock", holds: [brake, left, right] },
      duration: beat.value,
      fixed: true,
    },
    {
      stance: { time: "floorLeft", holds: [brake, landLeft.hold, right] },
      duration: landLeft.seconds,
      fixed: true,
    },
    {
      stance: { time: "floorRight", holds: [brake, ...floor] },
      duration: landRight.seconds,
      fixed: true,
    },
    {
      stance: { time: "settle", holds: [brake, ...floor] },
      duration: beat.value,
      fixed: true,
    },
    {
      stance: { time: "release", holds: floor, prefer: standQuietKey(body) },
      duration: beat.value,
    },
  ];
  const timed: ReturnType<typeof ropeHoldsClock> = ropeHoldsClock(context, steps, props.manner);
  if (!timed.success) return withContactWarnings(timed, held, framed, landedLeft, landedRight);
  const clock: IRopeHoldsClock = timed.value;
  const stationary: ReturnType<typeof readHumanValidation<boolean>> = readHumanValidation(
    context,
    () => reader.restsThrough?.(context.offset + clock.phases.end) ??
      (reader.prop.point === undefined && reader.prop.poseAt === undefined && reader.prop.tracks === undefined &&
        (reader.prop.articulate === undefined || reader.prop.hasArticulations === false)),
  );
  if (!stationary.success) return withContactWarnings(stationary, held, framed, landedLeft, landedRight, timed);
  if (!stationary.value)
    return withContactWarnings(ropeLineRefusal("line", site, "the bar must stay stationary until the descent ends", context.offset), held, framed, landedLeft, landedRight, timed);

  // Each entry station has been read back from its displayed pose. Rebind the
  // named prop before fitting, since a staged offset's internal name depends
  // on the fitted coordinates and grip custody is separate from foot supports.
  const propSupport: IAutoMovieMotionHumanContactWindowPropSupport = {
    kind: "prop",
    subject: rope,
    affordance: site,
    carries: false,
  };
  const brakePart = `${side}Hand` as const;
  const staged: IAutoMovieMotionHumanActionContext = {
    ...context,
    entry: {
      ...entry,
      supports: [
        ...entry.supports.filter(({ part }): boolean => part !== brakePart && part !== "leftFoot" && part !== "rightFoot"),
        { part: brakePart, kind: "grip", support: propSupport },
        { part: "leftFoot", kind: "plant", support: propSupport },
        { part: "rightFoot", kind: "plant", support: propSupport },
      ],
    },
  };
  const prepared: ReturnType<typeof AutoMovieMotionHumanBase.hang> = withContactWarnings(
    AutoMovieMotionHumanBase.hang(staged, clock), held, framed, landedLeft, landedRight, timed,
  );
  const base: IAutoMovieMotionHumanPreparedPart | null = prepared.value;
  if (base === null) return noHumanMotionValue(prepared);
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases: clock.phases,
    base: { ...prepared, value: {
      ...base,
      ...(prepared.success ? { ends: { kind: "standing" } } : {}),
      contacts: base.contacts.map(
        (contact): IAutoMovieMotionHumanPreparedContact =>
          contact.support.kind === "prop" && contact.support.subject === rope
            ? {
                ...contact,
                support: {
                  ...contact.support,
                  carries: false,
                  affordance: site,
                },
              }
            : contact,
      ),
    } },
    parts: [
      prepareHumanPart({
        defaults: [
          beat.use,
          step.use,
          ...(defaultSpeed === undefined ? [] : [defaultSpeed.use]),
        ],
      }),
    ],
  });

  function onLine(support: IAutoMovieMotionHumanContactWindowPropSupport): boolean {
    return support.subject === rope && (support.affordance === site || support.point === site);
  }

  function lock(foot: AutoMovieHumanSide, at: IAutoMovieVector3): IAutoMovieMotionHumanBase.IHold {
    return {
      effector: { type: "foot", side: foot },
      target: holder.at(at, UP),
    };
  }

  function landing(foot: AutoMovieHumanSide, from: IAutoMovieVector3): IAutoMovieResult<ILanding, IAutoMovieMotionError, null> {
    const target = {
      type: "surface",
      under: { ...from, y: bar.floor },
    } as const;
    const placed: ReturnType<ReturnType<typeof AutoMovieMotionHumanFrame.prepareAt>> =
      AutoMovieMotionHumanFrame.prepareAt(context, { target })(0);
    if (!placed.success) return placed;
    const ground: IAutoMovieRigidTransform = placed.value;
    const drop: number = from.y - ground.position.y;
    if (Math.abs(ground.position.y - bar.floor) > tolerance ||
      AutoMovieEngineQuaternion.rotateVector(ground.rotation, UP).y < upright ||
      drop <= tolerance ||
      drop > reach)
      return withContactWarnings(ropeLineRefusal("line", site, "enter one rope step above a level floor directly beneath the lock", context.offset), placed);
    const seconds: number = Math.max(beat.value, drop / speed);
    const value: ILanding = {
      seconds,
      hold: { effector: { type: "foot", side: foot }, target },
    };
    return { ...placed, value };
  }
}

interface ILanding {
  seconds: number;
  hold: IAutoMovieMotionHumanBase.IHold;
}
