import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanSegment,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanPostureRawTranslated } from "../body-kinematics/prepareHumanPostureRawTranslated";
import { preparePoseBones } from "../body-kinematics/preparePoseBones";
import type { IHumanGroupEdge as IEdge } from "./IHumanGroupEdge";
import type { IHumanGroupShiftEdge } from "./IHumanGroupShiftEdge";
import { refuseHumanGroupContact as refuse } from "./refuseHumanGroupContact";

/** Solve root displacements from the group sites' planar equality graph. */
export function alignHumanGroupRoots(
  axis: string,
  cast: ReadonlyMap<string, IAutoMovieMotionHumanSegment.IPerson>,
  edges: readonly IEdge[],
  anchor: string,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (!cast.has(anchor)) return refuse(axis, anchor, "the fixed actor must belong to its group");
  const poses: Map<string, IAutoMovieResolvedBones> = new Map();
  for (const [name, person] of cast) {
    if (person.holds.length !== 0 || person.standing.root === null)
      return refuse(axis, name, "aligned group members need an unheld standing entry");
    poses.set(name, preparePoseBones(person.performer.body)(person.standing));
  }
  const links = new Map<string, IHumanGroupShiftEdge[]>();
  for (const { a, b } of edges) {
    const delta = AutoMovieEngineVector3.subtract(
      a.point(poses.get(a.subject)!).point,
      b.point(poses.get(b.subject)!).point,
    );
    if (Math.abs(delta.y) > AutoMovieEngineFilmTolerance.SITE)
      return refuse(
        axis, [a.subject, b.subject], "group alignment cannot move a planted actor vertically",
      );
    connect(a.subject, b.subject, { x: delta.x, y: 0, z: delta.z });
    connect(b.subject, a.subject, { x: -delta.x, y: 0, z: -delta.z });
  }
  const shifts = new Map<string, IAutoMovieVector3>([
    [anchor, { x: 0, y: 0, z: 0 }],
  ]);
  // Map iteration visits the next attached member once, in edge order.
  for (const [subject, shift] of shifts)
    for (const { toward, delta } of links.get(subject) ?? []) {
      const target = AutoMovieEngineVector3.add(shift, delta);
      const prior = shifts.get(toward);
      if (prior === undefined) shifts.set(toward, target);
      else if (AutoMovieEngineVector3.distance(prior, target) > AutoMovieEngineFilmTolerance.REFINEMENT)
        return refuse(axis, [subject, toward], "the contact cycle cannot close with planar actor translations");
    }
  if (shifts.size !== cast.size)
    return refuse(axis, anchor, "every aligned performer must connect to the fixed actor");
  for (const [subject, shift] of shifts) {
    if (shift.x === 0 && shift.z === 0) continue;
    const person = cast.get(subject)!;
    person.initial = prepareHumanPostureRawTranslated(person.initial)(
      AutoMovieEngineVector3.add(person.initial.root, shift),
    );
    const root = person.standing.root!;
    person.standing = {
      ...person.standing,
      root: {
        ...root,
        translation: AutoMovieEngineVector3.add(root.translation, shift),
      },
    };
  }
  return { success: true, value: undefined };

  function connect(from: string, toward: string, delta: IAutoMovieVector3): void {
    const list = links.get(from) ?? [];
    if (list.length === 0) links.set(from, list);
    list.push({ toward, delta });
  }
}
