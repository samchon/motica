import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IChainJoint } from "./IChainJoint";

/**
 * Hang a body's links on a chain of hinges, head to tail.
 *
 * Each hinge stands at its joint with `+Y` up and `+X` back along the body
 * (`-Z`), so its travel bends the body behind it sideways. It rides the hinge
 * ahead of it, the first riding the head, and carries its own link's parts. The
 * engine's `fromModel` lowers the chain to revolute links in the same order, as
 * the chain wave laws read a body's links head to tail.
 *
 * @param builder The body's builder.
 * @param joints Each hinge's id, joint and carried parts, head to tail.
 * @param travel Degrees each hinge bends either way.
 */
export function addChainHinges<Id extends string, Dimension extends string>(
  builder: AutoMovieArchetypeBuilder<Id, Dimension>,
  joints: readonly IChainJoint<Id>[],
  travel: number,
): void {
  joints.forEach((joint: IChainJoint<Id>, index: number): void => {
    builder.affordance({
      id: joint.id,
      kind: "hinge",
      frame: AutoMovieArchetypeFrame.facing(joint.at, UP, BACK),
      extent: null,
      travel,
      reverse: travel,
      parts: [...joint.parts],
      ...(index === 0 ? {} : { rides: joints[index - 1]!.id }),
    });
  });
}

/** The hinges' axis. */
const UP: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 1, 0);

/** Along the body toward the tail. */
const BACK: IAutoMovieVector3 = AutoMovieEngineVector3.create(0, 0, -1);
