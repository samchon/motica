import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieAffordance,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanContactWindowPropSupport,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPreparedContact,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanRopeDescend,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanDefaults } from "../../authoring/AutoMovieMotionHumanDefaults";
import { AutoMovieMotionHumanEntry } from "../../authoring/AutoMovieMotionHumanEntry";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanPose } from "../../authoring/AutoMovieMotionHumanPose";
import { AutoMovieMotionHumanObject } from "../../perform/AutoMovieMotionHumanObject";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { admitHumanEntryBase } from "../action-entry/requireHumanEntryBase";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import { prepareHumanColliderPlacement } from "../collider-placement/prepareHumanColliderPlacement";
import { prepareBaseEntryGrip } from "../grasp/prepareBaseEntryGrip";
import type { ILine as IRopeLineLine } from "./rope-line/ILine";
import { read as ropeLineRead } from "./rope-line/read";
import { refusal as ropeLineRefusal } from "./rope-line/refusal";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Move an established four-point rope bearing down one clear span. */
export function prepareRopeFastSlide(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanRopeDescend,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const entered: ReturnType<typeof admitHumanEntryBase> = admitHumanEntryBase(context, ["hanging"]);
  if (!entered.success) return entered;
  const { distance, rope, line: site } = props;
  if (distance === undefined || distance <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "distance",
      value: distance,
      reason: "the slide needs a positive distance",
      fix: "give the travel in metres down the rope",
    }, context.offset);
  const defaultSpeed: IAutoMovieMotionHumanDefault.INumbered | undefined =
    props.speed === undefined
      ? AutoMovieMotionHumanDefaults.number(context, { key: "rope.descent" })
      : undefined;
  const measured: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "speed",
    props.speed ?? defaultSpeed!.value,
    { kind: "range", minimum: 0, maximum: null, unit: "m/s", open: "minimum" },
  );
  if (!measured.success) return humanValidationFailure(context, measured.errors);
  const speed: number = measured.value;
  // The Flash–Hogan stop-to-stop quintic has peak share rate 15/8 at
  // midspan. The same stop keys drive the placed root below.
  const duration: number = (distance / speed) * (15 / 8);

  const { body, entry } = context;
  const root = entry.pose.root;
  if (root === null || context.carrier !== undefined || entry.time !== context.offset ||
    (context.beneath?.length ?? 0) !== 0 ||
    AutoMovieEngineVector3.length(entry.velocity.linear) * duration > AutoMovieEngineFilmTolerance.REFINEMENT ||
    AutoMovieEngineVector3.length(entry.velocity.angular) * duration > REST_TURN ||
    entry.velocity.spins.some((rate): boolean => rate !== undefined &&
      AutoMovieEngineVector3.length(rate) * duration > REST_TURN))
    return entryRefusal("pose", "a slide starts from a stationary displayed lock", context.offset);

  const staged: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, rope);
  if (!staged.success) return staged;
  const reader: IAutoMovieMotionHumanPropReader = staged.value;
  const line: ReturnType<typeof ropeLineRead> = ropeLineRead(
    { ...context, prop: (): IAutoMovieMotionHumanPropReader => reader },
    rope,
    site,
  );
  if (!line.success) return line;
  const bar: IRopeLineLine = line.value;
  const section: IAutoMovieAffordance | undefined = reader.prop.affordances?.find(
    ({ id, kind }): boolean => id === site && kind === "bar",
  );
  const fixed: boolean = reader.prop.fixed === true && reader.prop.soft === undefined &&
    section?.frame.scale.x === 1 && bar.axis.y >= UPRIGHT;
  const stationary: ReturnType<typeof readHumanValidation<boolean>> = readHumanValidation(
    context,
    () => fixed && reader.restsThrough?.(context.offset + duration) === true,
  );
  if (!stationary.success) return stationary;
  if (!stationary.value)
    return ropeLineRefusal("line", site, "the slide needs a fixed upright bar at unit length scale throughout the move", context.offset);

  const grips: ReturnType<typeof prepareBaseEntryGrip> = prepareBaseEntryGrip(
    context,
  );
  for (const side of SIDES) {
    const hand: IAutoMovieMotionHumanEntryState.ISupport | null = AutoMovieMotionHumanEntry.support(
      context,
      `${side}Hand`,
    );
    const held: string | undefined = entry.holds[side];
    if ((held !== undefined && held !== rope) ||
      !(grips(side, onLine) || (hand?.kind === "bear" && belongs(hand))))
      return entryRefusal("hands", "both hands must already hold or bear on the named line", context.offset);
    const foot: IAutoMovieMotionHumanEntryState.ISupport | null = AutoMovieMotionHumanEntry.support(
      context,
      `${side}Foot`,
    );
    if (foot === null || (foot.kind !== "plant" && foot.kind !== "pivot" && foot.kind !== "bear") || !belongs(foot))
      return entryRefusal("feet", "both feet must already bear on the named line", context.offset);
  }
  if (entry.supports.some((contact): boolean =>
    !PARTS.some((part): boolean => part === contact.part) || !belongs(contact)))
    return entryRefusal("supports", "the slide needs the rope as its only support", context.offset);

  const bones: IAutoMovieResolvedBones = preparePoseBones(body)(entry.pose);
  const hands: IAutoMovieVector3[] = SIDES.map(
    (side): IAutoMovieVector3 => AutoMovieMotionHumanObject.prepareGrip(body, { side })(bones).position,
  );
  const left: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.leftToes]!.worldPosition;
  const right: IAutoMovieVector3 = bones[AutoMovieEngineBoneIndex.rightToes]!.worldPosition;
  const centre: IAutoMovieVector3 = AutoMovieEngineVector3.prepareLerp(left, right)(
    0.5,
  );
  const along = (point: IAutoMovieVector3): number =>
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(point, bar.low),
      bar.axis,
    );
  const off = (point: IAutoMovieVector3): IAutoMovieVector3 =>
    AutoMovieEngineVector3.subtract(
      point,
      AutoMovieEngineVector3.addScaled(bar.low, bar.axis, along(point)),
    );
  const tolerance: number = AutoMovieEngineFilmTolerance.SITE;
  if ([...hands, centre].some((point): boolean => AutoMovieEngineVector3.length(off(point)) > tolerance) ||
    AutoMovieEngineVector3.dot(off(left), off(right)) >= 0)
    return ropeLineRefusal("line", site, "the displayed palms must meet the bar and both feet must straddle it", context.offset);

  const stations: number[] = [...hands, left, right].map(along);
  if (stations.some((point): boolean => point < -tolerance || point > bar.length + tolerance))
    return ropeLineRefusal("line", site, "a displayed station is outside the bar's ends", context.offset);
  const lowest: number = Math.min(...prepareHumanColliderPlacement(body)(bones).flatMap(
    ({ pose, shapes }): number[] => shapes.map(
      (shape): number => AutoMovieEnginePhysics.preparePhysicalShapeBoundsLowest(shape)(pose),
    ),
  ));
  const maximum: number = Math.max(
    0,
    Math.min(...stations, (lowest - bar.floor - tolerance) / bar.axis.y),
  );
  if (distance > maximum)
    return refuseHumanMotion({
      kind: "reach",
      axis: "distance",
      value: distance,
      feasible: { kind: "range", minimum: 0, maximum, unit: "m", open: "minimum" },
      reason: "the slide must keep its stations on the bar and the posed body above the floor",
      fix: "shorten the slide or stage a higher starting lock",
    }, context.offset);

  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"slide">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [{ name: "slide", length: duration, fixed: true, event: false }],
  });
  if (!timed.success) return withContactWarnings(timed, entered, staged, line, stationary);
  const phases: typeof timed.value = timed.value;
  const held: IAutoMovieMotionHumanPreparedPart = AutoMovieMotionHumanBase.entered(
    context,
    { phases },
  );
  const from: IAutoMovieRigidTransform = {
    position: root.translation,
    rotation: root.rotation,
  };
  const moving: ReturnType<typeof AutoMovieMotionHumanPose.root> = AutoMovieMotionHumanPose.root(
    context,
    {
      phases,
      frame: "world",
      keys: [
        { time: "start", root: from },
        {
          time: "end",
          root: {
            ...from,
            position: AutoMovieEngineVector3.addScaled(
              from.position,
              bar.axis,
              -distance,
            ),
          },
        },
      ],
    },
  );
  if (!moving.success) return withContactWarnings(moving, entered, staged, line, stationary, timed);
  const support: IAutoMovieMotionHumanContactWindowPropSupport = {
    kind: "prop",
    subject: rope,
    affordance: site,
    carries: false,
  };
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: {
      ...held,
      tracks: [
        ...moving.value.tracks,
        ...held.tracks.filter(({ type }): boolean => type !== "root"),
      ],
      contacts: PARTS.map(
        (part): IAutoMovieMotionHumanPreparedContact => ({
          kind: "bear",
          part,
          support,
          start: 0,
          end: 1,
        }),
      ),
      events: [
        { name: "slide", time: 0 },
        { name: "stopped", time: phases.end },
      ],
      defaults: defaultSpeed === undefined ? [] : [defaultSpeed.use],
      ends: { kind: "hanging" },
    },
    parts: [],
  }), entered, staged, line, stationary, timed, moving);

  function onLine(line: IAutoMovieMotionHumanContactWindowPropSupport): boolean {
    return line.subject === rope && (line.affordance === site || line.point === site);
  }

  function belongs({ support }: IAutoMovieMotionHumanEntryState.ISupport): boolean {
    return support.kind === "prop" && onLine(support);
  }
}

function entryRefusal(axis: string, reason: string, filmTime: number): ReturnType<typeof refuseHumanMotion> {
  return refuseHumanMotion({
    kind: "base",
    axis,
    value: null,
    reason,
    fix: "stage a stationary hang with both hands and the foot lock on this bar",
  }, filmTime);
}

const SIDES: readonly AutoMovieHumanSide[] = ["left", "right"];
const PARTS: readonly IAutoMovieMotionHumanPreparedContact["part"][] = [
  "leftHand",
  "rightHand",
  "leftFoot",
  "rightFoot",
];
const REST_TURN: number = AutoMovieEngineFilmTolerance.REFINEMENT_ANGLE * Math.PI / 180;
const UPRIGHT: number = Math.cos(REST_TURN);
