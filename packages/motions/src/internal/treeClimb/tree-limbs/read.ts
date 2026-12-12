import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPropReader,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";
import type { IBranch } from "./IBranch";
import type { ITree } from "./ITree";
import { refusal } from "./refusal";

/*
 * A climbable tree read from its affordances in world metres: the bole as a
 * vertical bar and each lower branch as a level bar with its astride seat. A
 * branch's load limit falls off with the distance from its root as a
 * cantilever's does: the published load at the bar's frame, half the branch
 * out, scaled by that half length over the distance.
 */

/**
 * Read a tree.
 *
 * @param context The action's context.
 * @param subject The tree prop.
 * @returns The tree or the finding for missing or moving material.
 */
export function read(
  context: IAutoMovieMotionHumanActionContext,
  subject: string,
): IAutoMovieResult<ITree, IAutoMovieMotionError, null> {
  const reader: IAutoMovieMotionHumanPropReader | undefined = readHumanFrameProp(context, subject);
  if (reader === undefined)
    return refusal("tree", subject, `the performance has no tree named ${subject}`, context.offset);
  const items: readonly IAutoMovieAffordance[] =
    reader.prop.affordances ?? [];
  const bole: IAutoMovieAffordance | undefined = items.find(
    (item: IAutoMovieAffordance): boolean => item.id === "bole",
  );
  if (
    reader.prop.motion !== undefined ||
    bole?.radius === undefined ||
    bole.length === undefined
  )
    return refusal(
      "tree",
      subject,
      `${subject} is no fixed tree with a bole and branches`,
      context.offset,
    );
  const world: IAutoMovieRigidTransform = reader.frame(context.offset);
  function place(item: IAutoMovieAffordance): IAutoMovieVector3 {
    return AutoMovieEngineVector3.add(
      world.position,
      AutoMovieEngineQuaternion.rotateVector(
        world.rotation,
        item.frame.translation,
      ),
    );
  }
  function axis(item: IAutoMovieAffordance): IAutoMovieVector3 {
    return AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(world.rotation, item.frame.rotation),
      { x: 1, y: 0, z: 0 },
    );
  }
  const centre: IAutoMovieVector3 = place(bole);
  const branches: IBranch[] = [];
  for (let k: number = 0; ; k++) {
    const bar: IAutoMovieAffordance | undefined = items.find(
      (item: IAutoMovieAffordance): boolean => item.id === `branch${k}`,
    );
    const seat: IAutoMovieAffordance | undefined = items.find(
      (item: IAutoMovieAffordance): boolean => item.id === `seat${k}`,
    );
    if (
      bar?.length === undefined ||
      bar.radius === undefined ||
      seat === undefined
    )
      break;
    const direction: IAutoMovieVector3 = axis(bar);
    branches.push({
      index: k,
      site: bar.id,
      root: AutoMovieEngineVector3.add(
        place(bar),
        AutoMovieEngineVector3.scale(direction, -bar.length / 2),
      ),
      direction,
      length: bar.length,
      radius: bar.radius,
      load: bar.load ?? Infinity,
      seat: place(seat),
    });
  }
  if (branches.length === 0)
    return refusal("tree", subject, `${subject} has no branches to climb`, context.offset);
  return { success: true, value: {
    subject,
    bole: {
      foot: { ...centre, y: centre.y - bole.length / 2 },
      radius: bole.radius,
    },
    branches,
  } };
}
