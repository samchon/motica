import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * Copy original demands and apply one world-metre displacement per goal.
 *
 * The copy is made on write: the root, each goal in the world and the turn's
 * centre are new objects, and everything else is the source's own, as a
 * posture is a value no reader changes. A goal shared by two limbs or digits
 * stays shared and moves once. A moved goal's family (`family`) reads its
 * other goals in the same world, so they move with it, while the family keeps
 * its key, identity and owner, by which the planner matches it and keeps its
 * choice. A deep copy cannot carry a family, whose readers are functions.
 */
export function prepareHumanPostureRawTranslated(
  source: IAutoMovieMotionHumanPosture,
): (root: IAutoMovieVector3) => IAutoMovieMotionHumanPosture {
  const limbs = (["leftLeg", "rightLeg", "leftArm", "rightArm"] as const)
    .map((limb) => ({ limb, goal: source.limbs[limb] }))
    .filter(
      ({ goal }, k, all): boolean =>
        goal !== undefined &&
        goal.on === undefined &&
        all.findIndex((other): boolean => other.goal === goal) === k,
    );
  const digits = (
    Object.entries(source.digits ?? {}) as [
      keyof NonNullable<IAutoMovieMotionHumanPosture["digits"]>,
      NonNullable<IAutoMovieMotionHumanPosture["digits"]>[keyof NonNullable<
        IAutoMovieMotionHumanPosture["digits"]
      >],
    ][]
  ).filter(
    ([, goal], k, all): boolean =>
      goal !== undefined &&
      goal.on === undefined &&
      limbs.every((other): boolean => (other.goal as object) !== goal) &&
      all.findIndex(([, other]): boolean => other === goal) === k,
  );
  return (root: IAutoMovieVector3): IAutoMovieMotionHumanPosture => {
    const delta: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      root,
      source.root,
    );
    const moveLimb = (goal: IAutoMovieHumanLimbGoal): IAutoMovieHumanLimbGoal => ({
      ...goal,
      point: AutoMovieEngineVector3.add(goal.point, delta),
      bend: AutoMovieEngineVector3.add(goal.bend, delta),
      ...(goal.family === undefined
        ? {}
        : { family: moveFamily(goal.family, moveLimb) }),
    });
    // Each moved goal by its source, so every alias reads the moved one.
    const moved: Map<object, object> = new Map();
    for (const { goal } of limbs) moved.set(goal!, moveLimb(goal!));
    for (const [, goal] of digits)
      moved.set(goal!, {
        ...goal!,
        point: AutoMovieEngineVector3.add(goal!.point, delta),
      });
    const swap = <T>(goal: T): T =>
      (goal !== undefined && moved.has(goal as object)
        ? moved.get(goal as object)
        : goal) as T;
    const out: IAutoMovieMotionHumanPosture = {
      ...source,
      root: { ...root },
      limbs: Object.fromEntries(
        Object.entries(source.limbs).map(([limb, goal]) => [limb, swap(goal)]),
      ) as IAutoMovieMotionHumanPosture["limbs"],
    };
    if (source.digits !== undefined)
      out.digits = Object.fromEntries(
        Object.entries(source.digits).map(([digit, goal]) => [digit, swap(goal)]),
      ) as NonNullable<IAutoMovieMotionHumanPosture["digits"]>;
    if (source.rotation !== undefined)
      out.rotation = {
        ...source.rotation,
        about: AutoMovieEngineVector3.add(source.rotation.about, delta),
      };
    return out;
  };
}

/**
 * The same family with every goal it reads moved: its key, identity, owner,
 * axes and `choose` are the source family's own.
 */
function moveFamily(
  family: IAutoMovieHumanLimbGoal.IFamily,
  move: (goal: IAutoMovieHumanLimbGoal) => IAutoMovieHumanLimbGoal,
): IAutoMovieHumanLimbGoal.IFamily {
  if ("atPrepared" in family)
    return {
      ...family,
      atPrepared: (
        write: IAutoMovieMotionHumanPrimitive["write"],
      ): IAutoMovieHumanLimbGoal => move(family.atPrepared(write)),
    };
  return {
    ...family,
    at: (values: readonly number[]): IAutoMovieHumanLimbGoal =>
      move(family.at(values)),
  };
}
