import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanClimbLadder,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanLadder,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieMotionHumanSupport,
  IAutoMovieQuaternion,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readPreparedHumanPlan } from "../action-preparation/readPreparedHumanPlan";
import type { ILadderAccessGrip } from "../climbing/ILadderAccessGrip";
import { prepareRung as humanLadderPrepareRung } from "../climbing/human-ladder/prepareRung";
import type { IPair as ILadderAccessRailsPair } from "../climbing/ladder-access-rails/IPair";
import type { IRail as ILadderAccessRailsRail } from "../climbing/ladder-access-rails/IRail";
import { prepareRead as ladderAccessRailsPrepareRead } from "../climbing/ladder-access-rails/prepareRead";
import type { ISurface as ILadderAccessSurfaceSurface } from "../climbing/ladder-access-surface/ISurface";
import { ladderAccessSurface } from "../climbing/ladderAccessSurface";
import { BEAT as PLAN_LADDER_ACCESS_BOUNDS_BEAT } from "../climbing/plan-ladder-access-bounds/BEAT";
import { EDGE_BUFFER as PLAN_LADDER_ACCESS_BOUNDS_EDGE_BUFFER } from "../climbing/plan-ladder-access-bounds/EDGE_BUFFER";
import { EDGE_RISE as PLAN_LADDER_ACCESS_BOUNDS_EDGE_RISE } from "../climbing/plan-ladder-access-bounds/EDGE_RISE";
import { FLOOR_STANCE as PLAN_LADDER_ACCESS_BOUNDS_FLOOR_STANCE } from "../climbing/plan-ladder-access-bounds/FLOOR_STANCE";
import { GRIP_HEIGHT as PLAN_LADDER_ACCESS_BOUNDS_GRIP_HEIGHT } from "../climbing/plan-ladder-access-bounds/GRIP_HEIGHT";
import { GRIP_LOAD as PLAN_LADDER_ACCESS_BOUNDS_GRIP_LOAD } from "../climbing/plan-ladder-access-bounds/GRIP_LOAD";
import { HEEL_ROOM as PLAN_LADDER_ACCESS_BOUNDS_HEEL_ROOM } from "../climbing/plan-ladder-access-bounds/HEEL_ROOM";
import { LANDING_MARGIN as PLAN_LADDER_ACCESS_BOUNDS_LANDING_MARGIN } from "../climbing/plan-ladder-access-bounds/LANDING_MARGIN";
import { MAX_GAP as PLAN_LADDER_ACCESS_BOUNDS_MAX_GAP } from "../climbing/plan-ladder-access-bounds/MAX_GAP";
import { RELEASE as PLAN_LADDER_ACCESS_BOUNDS_RELEASE } from "../climbing/plan-ladder-access-bounds/RELEASE";
import { SETTLE as PLAN_LADDER_ACCESS_BOUNDS_SETTLE } from "../climbing/plan-ladder-access-bounds/SETTLE";
import { SOLE_MARGIN as PLAN_LADDER_ACCESS_BOUNDS_SOLE_MARGIN } from "../climbing/plan-ladder-access-bounds/SOLE_MARGIN";
import { seatLadderAccessGrips } from "../climbing/seatLadderAccessGrips";
import { prepareHumanFootPoint } from "../dance-choreography/prepareHumanFootPoint";
import { prepareHumanFrame } from "../floor-support/crawl/prepareHumanFrame";
import { GET_UP_POSES } from "../floor-support/recovery/GET_UP_POSES";
import { prepareHumanFootSockets } from "../foot-support/prepareHumanFootSockets";
import type {
  ISupportTrajectoryStaged,
} from "../locomotion/ISupportTrajectoryStaged";
import { prepareStandPosture } from "../locomotion/prepareStandPosture";
import { SIDES } from "../reference-frames/SIDES";
import type { IHumanFramePrepared } from "../stair-contact/IHumanFramePrepared";
import type { ILadderPlacing } from "./ILadderPlacing";
import type { ILadderPoint } from "./ILadderPoint";
import type { ILadderStanced } from "./ILadderStanced";
import type { ILadderStep } from "./ILadderStep";
import type { ISupportContactPlaced } from "./ISupportContactPlaced";
import type { ISupportContactStance } from "./ISupportContactStance";
import { ladderStances } from "./ladderStances";
import { planSupport } from "./planSupport";
import {
  supportContactPlacements,
} from "./supportContactPlacements";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";
import { readHumanPropBinding } from "../human-performance-reading/readHumanPropBinding";

/**
 * Connect a fixed rung ladder's floor and upper surface in either direction.
 * Every target is a floor point, a point on a real rung or rail, or the
 * landing's surface. The shared support planner fits each change of load. The
 * ascent ends with both feet at an edge stance just inside the landing's near
 * edge; a descent first steps each foot, one at a time, from where the
 * performer stands to that edge stance, then replays the ascent backwards.
 * Parameter context: The actor and fixed placed geometry.
 * Parameter ladder: The existing physical rung geometry.
 * Parameter exit: The upper supporting surface and selected direction.
 * Parameter gripsBy: The handholds used before the upper transfer.
 * Returns: A fully staged continuous multi-contact route.
 * If the geometry and initial standing stance do not
 * admit the route or a contact cannot bear.
 */
export function planLadderAccess(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanClimbLadder.IParams>,
  ladder: IAutoMovieMotionHumanLadder.ILadder,
  exit: IAutoMovieMotionHumanClimbLadder.ILanding,
  gripsBy: "rungs" | "rails" = "rungs",
): ReturnType<typeof planSupport> {
  const body: IAutoMovieMotionHumanBody = context.body;
  const frame: IHumanFramePrepared = prepareHumanFrame(ladder.frame);
  const down: boolean = exit.direction === "down";
  const bound: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, exit.prop);
  if (!bound.success) return bound;
  const landing: IAutoMovieMotionHumanPropReader = bound.value;
  const surface: ILadderAccessSurfaceSurface | undefined = ladderAccessSurface(
    landing.prop,
    exit.point,
  );
  function refuse(reason: string): ReturnType<typeof refuseHumanMotion> {
    return refuseHumanMotion({
      kind: "affordance",
      axis: "landing.point",
      value: exit.point,
      reason,
      fix: "stage a fixed horizontal surface directly above the ladder and face it from the departure side",
    });
  }
  if (surface === undefined)
    return refuse(
      "the named landing needs a fixed surface with width and depth",
    );

  const model: IAutoMovieRigidTransform = landing.frame(context.offset);
  const center: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    model.position,
    AutoMovieEngineQuaternion.rotateVector(
      model.rotation,
      surface.frame.translation,
    ),
  );
  const turn: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
    model.rotation,
    surface.frame.rotation,
  );
  const normal: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    turn,
    {
      x: 0,
      y: 1,
      z: 0,
    },
  );
  const across: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    turn,
    {
      x: 1,
      y: 0,
      z: 0,
    },
  );
  const into: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(turn, {
    x: 0,
    y: 0,
    z: 1,
  });
  const local: IAutoMovieVector3 = frame.local(center);
  const yaw: number = ladder.frame.yaw;
  const acrossIn: IAutoMovieVector3 = frame.local(
    AutoMovieEngineVector3.add(center, across),
  );
  const intoIn: IAutoMovieVector3 = frame.local(
    AutoMovieEngineVector3.add(center, into),
  );
  if (
    normal.y < 0.999 ||
    Math.abs(acrossIn.z - local.z) > 0.03 ||
    Math.abs(intoIn.x - local.x) > 0.03
  )
    return refuse(
      "the landing must be level and aligned to the ladder's upper edge",
    );
  const near: number = local.z - surface.depth / 2;
  const height: number = local.y;
  const lastRung: number =
    (ladder.rungs?.at(-1)?.center.y ??
      ladder.frame.origin.y + ladder.count * ladder.spacing) -
    ladder.frame.origin.y;
  if (
    -near > 0.03 ||
    near > PLAN_LADDER_ACCESS_BOUNDS_MAX_GAP ||
    height < ladder.spacing ||
    height > lastRung + 0.5 * ladder.spacing
  )
    return refuse(
      "the staged landing does not meet the ladder at a reachable height and depth",
    );
  const expected: number = Math.max(
    1,
    ladder.rungs === undefined
      ? Math.floor((height - 0.35 * ladder.spacing) / ladder.spacing)
      : ladder.rungs.filter(
          (rung: IAutoMovieMotionHumanLadder.IRung): boolean =>
            rung.center.y <=
            ladder.frame.origin.y + height - 0.35 * ladder.spacing,
        ).length,
  );
  if (context.params.rungs !== undefined && context.params.rungs !== expected)
    return refuse(
      "the specified last rung does not meet the named landing (needs " +
        expected +
        ")",
    );
  const trace: IAutoMovieVector3 = frame.local(context.entry.posture.root);
  const heelRoom: number =
    PLAN_LADDER_ACCESS_BOUNDS_HEEL_ROOM * body.measure.footLength;
  if (
    context.entry.base.kind !== "standing" ||
    Math.abs(AutoMovieEngineMath.wrapDegrees(context.entry.posture.yaw - yaw)) >
      15 ||
    Math.abs(trace.x) > 0.15 ||
    (down
      ? trace.z < near + heelRoom || trace.z > near + surface.depth - 0.08
      : trace.z >= -0.1 || -trace.z > 0.55)
  )
    return refuse(
      "the performer is outside the standing approach to this route",
    );

  const ladderBinding: ReturnType<typeof readHumanPropBinding> = readHumanPropBinding(context, context.params.ladder);
  if (!ladderBinding.success) return ladderBinding;
  const ladderProp: IAutoMovieMotionHumanPropReader = ladderBinding.value;
  if (
    ladderProp.prop.motion !== undefined ||
    ladderProp.prop.hasArticulations === true
  )
    return refuse("the ladder must remain fixed through the transfer");
  const readRails: ILadderAccessRailsPair | undefined =
    ladderAccessRailsPrepareRead(ladderProp, frame)(context.offset);
  if (readRails === undefined)
    return refuse("the top transfer needs two fixed side rails on the ladder");
  // Bound after narrowing: the hoisted `hand` below reads it.
  const sideRails: ILadderAccessRailsPair = readRails;

  type Points = Record<AutoMovieHumanSide, IAutoMovieVector3>;
  const rung: ReturnType<typeof humanLadderPrepareRung> =
    humanLadderPrepareRung(ladder);
  const dip: number = Math.abs(body.rest[AutoMovieEngineBoneIndex.leftFoot]!.x);
  if (
    dip + PLAN_LADDER_ACCESS_BOUNDS_SOLE_MARGIN >
      Math.min(
        ladder.width,
        ...(ladder.rungs
          ?.slice(0, expected)
          .map(
            (rung: IAutoMovieMotionHumanLadder.IRung): number => rung.width,
          ) ?? []),
      ) /
        2 ||
    Math.abs(local.x) + dip + PLAN_LADDER_ACCESS_BOUNDS_SOLE_MARGIN >
      surface.width / 2 ||
    heelRoom + PLAN_LADDER_ACCESS_BOUNDS_LANDING_MARGIN > surface.depth
  )
    return refuse("the rung or landing does not leave room for both soles");

  function stage(
    part: IAutoMovieMotionHumanSupport.IContact["part"],
    kind: IAutoMovieMotionHumanSupport.IContact["kind"],
    point: ILadderPoint,
  ): ILadderPlacing {
    return {
      contact: {
        part,
        kind,
        target: { kind: "prop", subject: point.subject, point: point.key },
      },
      staged: point,
    };
  }
  const floor: IAutoMovieMotionHumanPosture = prepareStandPosture(body)(
    frame.point({ x: 0, y: 0, z: -PLAN_LADDER_ACCESS_BOUNDS_FLOOR_STANCE }),
    yaw,
  );
  const entered: IAutoMovieResolvedBones = body.poseResolution.resolveMap(
    context.entry.pose,
  );
  const toes: Points = {
    left: entered[AutoMovieEngineBoneIndex.leftToes]!.worldPosition,
    right: entered[AutoMovieEngineBoneIndex.rightToes]!.worldPosition,
  };
  function neutralToe(side: AutoMovieHumanSide): IAutoMovieVector3 {
    const leg: IAutoMovieHumanLimbGoal =
      floor.limbs[side === "left" ? "leftLeg" : "rightLeg"]!;
    return prepareHumanFootPoint(body, side, "mtp")()({
      ankle: leg.point,
      rotation: leg.rotation!,
    });
  }
  const neutral: Points = {
    left: neutralToe("left"),
    right: neutralToe("right"),
  };
  const soleLift: Readonly<Record<AutoMovieHumanSide, number>> = {
    left: neutral.left.y - ladder.frame.origin.y,
    right: neutral.right.y - ladder.frame.origin.y,
  };
  for (const side of SIDES) {
    const sole: number = Math.min(
      ...prepareHumanFootSockets(
        body,
        side,
      )(entered).map((socket) => socket.point.y),
    );
    const expected: number = ladder.frame.origin.y + (down ? height : 0);
    if (Math.abs(sole - expected) > 0.025)
      return refuse("the entering soles are above or below the named surface");
  }
  function feet(side: AutoMovieHumanSide, up: boolean): ILadderPlacing {
    const part: IAutoMovieMotionHumanSupport.IContact["part"] =
      side === "left" ? "leftFoot" : "rightFoot";
    if (up)
      return stage(part, "bear", {
        subject: exit.prop,
        key: exit.point + ":" + side,
        point: frame.point({
          x: side === "left" ? dip : -dip,
          y: height + soleLift[side],
          z: near + heelRoom,
        }),
      });
    const at: IAutoMovieVector3 = down ? neutral[side] : toes[side];
    return {
      contact: {
        part,
        kind: "bear",
        target: {
          kind: "point",
          frame: "world",
          at,
          normal: { x: 0, y: 1, z: 0 },
        },
      },
    };
  }
  const grips: number = Math.max(
    2,
    Math.round(
      (PLAN_LADDER_ACCESS_BOUNDS_GRIP_HEIGHT * body.measure.stature) /
        ladder.spacing,
    ),
  );
  function hand(side: AutoMovieHumanSide, level: number): ILadderPlacing {
    const part: IAutoMovieMotionHumanClimbLadder.Limb =
      side === "left" ? "leftHand" : "rightHand";
    if (gripsBy === "rungs" && level <= ladder.count)
      return stage(part, "grip", {
        subject: context.params.ladder,
        key: "rung" + level + ":" + side,
        point: rung(
          level,
          (side === "left" ? 1 : -1) *
            Math.min(
              (ladder.rungs?.[level - 1]?.width ?? ladder.width) * 0.37,
              body.measure.chestBreadth / 2,
            ),
        ),
        grip: { rail: false, rung: ladder.rungs?.[level - 1] },
      });
    const rail: ILadderAccessRailsRail = sideRails[side];
    const wanted: number =
      (ladder.frame.origin.y + level * ladder.spacing - rail.center.y) /
      rail.axis.y;
    const along: number = Math.min(rail.half, Math.max(-rail.half, wanted));
    return stage(part, "grip", {
      subject: context.params.ladder,
      key: rail.id + ":" + level,
      point: AutoMovieEngineVector3.add(
        rail.center,
        AutoMovieEngineVector3.scale(rail.axis, along),
      ),
      grip: { rail: !rail.id.startsWith("rung"), rung: undefined },
    });
  }
  function foot(side: AutoMovieHumanSide, level: number): ILadderPlacing {
    const crown: IAutoMovieVector3 = rung(
      level,
      side === "left" ? dip : -dip,
      "crown",
    );
    return stage(side === "left" ? "leftFoot" : "rightFoot", "bear", {
      subject: context.params.ladder,
      key: "foot" + level + ":" + side,
      point: { ...crown, y: crown.y + soleLift[side] },
    });
  }
  // Take the real rails before changing either foot from a rung to the
  // ledge, including a shorter actor whose last rung grips still fit.
  const railLevel: number = Math.max(ladder.count + 1, grips + expected);
  const ascent: ILadderStep[] = [
    {
      place: SIDES.map(
        (side: AutoMovieHumanSide): ILadderPlacing => feet(side, false),
      ),
      event: "floor",
      duration: PLAN_LADDER_ACCESS_BOUNDS_SETTLE,
      stood: true,
    },
    ...SIDES.map(
      (side: AutoMovieHumanSide): ILadderStep => ({
        place: [hand(side, grips)],
        event: side + "Grip",
      }),
    ),
    ...Array.from(
      { length: expected },
      (_: unknown, i: number): number => i + 1,
    ).flatMap((n: number): ILadderStep[] =>
      SIDES.flatMap(
        (side: AutoMovieHumanSide): ILadderStep[] => [
          { place: [hand(side, grips + n)], event: side + "Hand" + n },
          { place: [foot(side, n)], event: side + "Foot" + n },
        ],
      ),
    ),
    ...(gripsBy === "rungs" && grips + expected <= ladder.count
      ? SIDES.map(
          (side: AutoMovieHumanSide): ILadderStep => ({
            place: [hand(side, railLevel)],
            event: side + "TopRail",
          }),
        )
      : []),
    ...SIDES.map(
      (side: AutoMovieHumanSide): ILadderStep => ({
        place: [feet(side, true)],
        event: side + "Landing",
      }),
    ),
    ...SIDES.map(
      (side: AutoMovieHumanSide): ILadderStep => ({
        place: [],
        release: side,
        event: side + "Release",
        duration: PLAN_LADDER_ACCESS_BOUNDS_RELEASE,
        stood: true,
      }),
    ),
    {
      place: [],
      event: "landing",
      duration: PLAN_LADDER_ACCESS_BOUNDS_SETTLE,
      stood: true,
    },
  ];
  const history: ILadderStanced[] = ladderStances(ascent);
  // A descent replays the ascent backwards, but first steps each foot, one
  // at a time, from where the performer stands on the landing back to the
  // edge stance the ascent ends on, so the side rails are within reach.
  function entryFoot(side: AutoMovieHumanSide): ILadderPlacing {
    return stage(side === "left" ? "leftFoot" : "rightFoot", "bear", {
      subject: exit.prop,
      key: exit.point + ":" + side + ":entry",
      point: toes[side],
    });
  }
  const entry: ILadderPlacing[][] = down
    ? [
        [entryFoot("left"), entryFoot("right")],
        [feet("left", true), entryFoot("right")],
      ]
    : [];
  const trajectory: ILadderStanced[] = down
    ? [
        {
          stance: {
            contacts: entry[0]!.map(
              (
                placing: ILadderPlacing,
              ): IAutoMovieMotionHumanSupport.IContact => placing.contact,
            ),
            event: "landingEntry",
            duration: PLAN_LADDER_ACCESS_BOUNDS_SETTLE,
            prefer: GET_UP_POSES.stood,
          },
          placings: entry[0]!,
        },
        {
          stance: {
            contacts: entry[1]!.map(
              (
                placing: ILadderPlacing,
              ): IAutoMovieMotionHumanSupport.IContact => placing.contact,
            ),
            event: "leftEdge",
            duration: PLAN_LADDER_ACCESS_BOUNDS_BEAT,
            prefer: GET_UP_POSES.stood,
          },
          placings: entry[1]!,
        },
        // Each key is solved from the one before; a descent that starts on
        // the landing would carry its lean onto the rungs, so every descending
        // stance prefers the upright stand over its feet.
        ...[...history].reverse().map(
          ({ stance, placings }: ILadderStanced): ILadderStanced => ({
            stance: { ...stance, prefer: GET_UP_POSES.stood },
            placings,
          }),
        ),
      ]
    : history;
  // The point each distinct contact of the plan stages, by the contact's
  // identity in the plan (`supportContactPlacements`, the numbering the support
  // planner gives), read from the placing laid for it.
  const stagedOf: (ILadderPoint | undefined)[] = [];
  const authored: IAutoMovieMotionHumanSupport.IStance[] = trajectory.map(
    ({ stance }: ILadderStanced): IAutoMovieMotionHumanSupport.IStance =>
      stance,
  );
  const placements: readonly ISupportContactStance[] =
    supportContactPlacements(authored);
  placements.forEach((stance: ISupportContactStance, i: number): void => {
    stance.contacts.forEach(
      (contact: ISupportContactPlaced, j: number): void => {
        // The point is written where the contact is set down.
        if (contact.placed === i)
          stagedOf[contact.identity] = trajectory[i]!.placings[j]!.staged;
      },
    );
  });
  function landed(contact: IAutoMovieMotionHumanSupport.IContact): boolean {
    return (
      contact.target !== undefined &&
      contact.target !== "on" &&
      contact.target.kind === "prop" &&
      contact.target.subject === exit.prop
    );
  }
  const gripWindows: ILadderAccessGrip[] = [];
  const planned = planSupport(
    {
      ...context,
      params: { stances: authored },
    },
    {
      placements,
      via: (
        previous: IAutoMovieMotionHumanSupport.IContact,
        next: IAutoMovieMotionHumanSupport.IContact,
      ): IAutoMovieVector3[] | undefined => {
        if (!next.part.endsWith("Foot") || landed(previous) === landed(next))
          return undefined;
        const side: AutoMovieHumanSide =
          next.part === "leftFoot" ? "left" : "right";
        function above(z: number): IAutoMovieVector3 {
          return frame.point({
            x: side === "left" ? dip : -dip,
            y:
              height +
              soleLift[side] +
              body.measure.footLength * PLAN_LADDER_ACCESS_BOUNDS_EDGE_RISE,
            z,
          });
        }
        const beforeEdge: IAutoMovieVector3 = above(
          near - body.measure.footLength * PLAN_LADDER_ACCESS_BOUNDS_EDGE_BUFFER,
        );
        const beyondEdge: IAutoMovieVector3 = above(near + heelRoom);
        return landed(next)
          ? [beforeEdge, beyondEdge]
          : [beyondEdge, beforeEdge];
      },
      level: landed,
      staged: (
        contact: ISupportContactPlaced,
      ): ISupportTrajectoryStaged | undefined => {
        const one: ILadderPoint | undefined = stagedOf[contact.identity];
        return one === undefined ? undefined : { point: one.point, normal };
      },
      observe: (
        window: IAutoMovieMotionHumanContactWindow,
        contact: ISupportContactPlaced,
      ): void => {
        const one: ILadderPoint | undefined = stagedOf[contact.identity];
        if (
          window.kind !== "grip" ||
          one === undefined ||
          one.subject !== context.params.ladder
        )
          return;
        const grip: ILadderPoint["grip"] = one.grip;
        if (grip === undefined) return;
        gripWindows.push({
          side: contact.part === "leftHand" ? "left" : "right",
          point: one.point,
          rail: grip.rail,
          ...(grip.rung === undefined ? {} : { rung: grip.rung }),
          window,
        });
      },
    },
  );
  if (!planned.success && planned.value === null) return planned;
  const plan = planned.value!;
  // The direction the gripping palms face, for the rung and rail seats.
  const intoLadder: IAutoMovieVector3 = prepareHumanFrame({
    origin: { x: 0, y: 0, z: 0 },
    yaw,
  }).point({ x: 0, y: 0, z: -1 });
  const contacts: IAutoMovieMotionHumanContactWindow[] = plan.contacts.map(
    (
      window: IAutoMovieMotionHumanContactWindow,
    ): IAutoMovieMotionHumanContactWindow =>
      window.kind === "grip"
        ? { ...window, load: PLAN_LADDER_ACCESS_BOUNDS_GRIP_LOAD }
        : window,
  );
  function prepareAccess(
    source: IAutoMovieMotionHumanActionPlan,
  ): IAutoMovieMotionHumanActionPlan {
    const { prepare: _prepare, ...prepared } = source;
    return {
      ...prepared,
      ...seatLadderAccessGrips(body, intoLadder, source, gripWindows),
      contacts,
      ...(planned.success ? { base: { kind: "standing" } } : {}),
    };
  }
  return { ...planned, value: {
    ...prepareAccess(plan),
    prepare: (): ReturnType<typeof readPreparedHumanPlan> => {
      const settled: ReturnType<typeof readPreparedHumanPlan> = readPreparedHumanPlan(plan);
      return settled.success ? { ...settled, value: prepareAccess(settled.value) } : settled;
    },
  } };
}
