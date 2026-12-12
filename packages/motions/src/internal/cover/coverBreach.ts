import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionEvent,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanCover,
  IAutoMovieMotionHumanCoverBreach,
  IAutoMovieMotionHumanKick,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanPreparedDrive,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanCurve } from "../prepared-tracks/prepareHumanCurve";
import { kick } from "../striking-actions/kick";
import { refuseCoverWall } from "./refuseCoverWall";

/**
 * Breach a closed hinged door: a push kick with the ball of the foot at the
 * leaf's push-side handle, the latch side, and the leaf's hinge driven open
 * from the kick's impact on a minimum-jerk swing. A door archetype opens toward
 * `+Z`, the pull side, so the performer must stand on its `-Z` side; a door
 * that would open toward the performer is refused, and the kick refuses a
 * handle out of its reach.
 * Parameter context: The action's context.
 * Parameter p: The breach.
 * Returns: The kick with the hinge drive and a `doorOpen` event.
 * If the prop has no hinge or push handle, or the
 * performer stands on the side the leaf opens toward.
 */
export function coverBreach(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanCover.IParams>,
  p: IAutoMovieMotionHumanCoverBreach,
): ReturnType<typeof kick> {
  const reader: IAutoMovieMotionHumanPropReader = context.prop(p.door);
  function find(id: string): IAutoMovieAffordance | undefined {
    return reader.prop.affordances?.find(
      (item: IAutoMovieAffordance): boolean => item.id === id,
    );
  }
  if (reader.prop.hasArticulations !== true || find("push") === undefined)
    return refuseCoverWall(
      "door",
      p.door,
      "the door has no hinged leaf with a push handle",
      context.offset,
    );
  const world: IAutoMovieRigidTransform = reader.frame(context.offset);
  const opens: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
    world.rotation,
    {
      x: 0,
      y: 0,
      z: 1,
    },
  );
  if (
    AutoMovieEngineVector3.dot(
      AutoMovieEngineVector3.subtract(
        context.entry.posture.root,
        world.position,
      ),
      opens,
    ) >= 0
  )
    return refuseCoverWall(
      "door",
      p.door,
      "the door opens toward the performer; breach it from its push side",
      context.offset,
    );
  const params: IAutoMovieMotionHumanKick.IParams = {
    technique: "push",
    at: { kind: "prop", subject: p.door, point: "push" },
  };
  const strike: ReturnType<typeof kick> = kick({
    ...context,
    params,
  });
  if (!strike.success) return strike;
  const struck: IAutoMovieMotionHumanPrepared = strike.value;
  const at: number =
    struck.events.find(
      (event: IAutoMovieMotionEvent): boolean => event.name === "impact",
    )?.time ?? 0.5 * struck.end;

  const opened: number = at + SWING;
  // The action retains the drive through its end after the leaf opens.
  // If it ends sooner, placement clips the drive at the action's end.
  const drive: IAutoMovieMotionHumanPreparedDrive = {
    prop: p.door,
    articulation: "hinge",
    travel: prepareHumanCurve({
      type: "scalar",
      keys: [
        { type: "stop", time: at, value: 0 },
        { type: "stop", time: opened, value: OPEN },
        ...(opened < struck.end
          ? [{ type: "stop" as const, time: struck.end, value: OPEN }]
          : []),
      ],
    }),
  };
  const value: IAutoMovieMotionHumanPrepared = {
    ...struck,
    interrupts: {},
    yields: [],
    events: [
      ...struck.events,
      { name: "doorOpen", time: Math.min(struck.end, opened) },
    ],
    drives: [...struck.drives, drive],
  };
  return { ...strike, value };
}

/**
 * Seconds the leaf takes to swing open from the impact (provisional: a door
 * kicked off its latch).
 */
const SWING: number = 0.45;

/**
 * How far the leaf swings open, degrees (provisional: a door kicked wide).
 */
const OPEN: number = 90;
