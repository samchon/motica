import type {
  IAutoMovieGeometryError,
  IAutoMoviePhysicalShape,
  IAutoMoviePlanarPoint,
  IAutoMovieQuaternion,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineDrawing } from "../../../drawing/AutoMovieEngineDrawing";
import { AutoMovieEngineRigidTransform } from "../../../math/AutoMovieEngineRigidTransform";
import type { AutoMovieEnginePhysicsFaceContactTypes } from "../../../physics/AutoMovieEnginePhysicsFaceContactTypes";
import type { AutoMovieEnginePhysicsGjkTypes } from "../../../physics/AutoMovieEnginePhysicsGjkTypes";
import { readPhysicalShapeHull } from "../../convex-hull/physical-hull/readPhysicalShapeHull";
import { inverse as inverseQuaternion } from "../../rotation/quaternion/inverse";
import { multiply as multiplyQuaternion } from "../../rotation/quaternion/multiply";
import { rotateVector as rotateVectorQuaternion } from "../../rotation/quaternion/rotateVector";
import { UP } from "../../vectors/vector3/UP";
import { add as addVector3 } from "../../vectors/vector3/add";
import { addScaled as addScaledVector3 } from "../../vectors/vector3/addScaled";
import { distance as distanceVector3 } from "../../vectors/vector3/distance";
import { dot as dotVector3 } from "../../vectors/vector3/dot";
import { prepareLerp as prepareLerpVector3 } from "../../vectors/vector3/prepareLerp";
import { scale as scaleVector3 } from "../../vectors/vector3/scale";
import { subtract as subtractVector3 } from "../../vectors/vector3/subtract";
import { preparePhysicalShapeFrame } from "../frame/preparePhysicalShapeFrame";
import { physicalShapeGjkWitness } from "../gjk/physicalShapeGjkWitness";
import { prepareReadShapeSupport } from "../support/prepareReadShapeSupport";

/**
 * Prepare a face outline's contact with repeatedly placed shapes.
 *
 * `column` is in face space with nonzero Y and defaults to the face normal. A
 * terrain owning world-horizontal bounds can pass its local world vertical,
 * keeping the same boundary at every height.
 */
export function preparePhysicalShapeFaceContact(
  face: IAutoMovieRigidTransform,
  outline: readonly IAutoMovieVector3[],
  column: IAutoMovieVector3 = UP,
): IAutoMovieResult<AutoMovieEnginePhysicsFaceContactTypes.PrepareShape, IAutoMovieGeometryError, null> {
  const partitioned = partition(outline);
  if (!partitioned.success) return partitioned;
  const pieces: readonly (readonly ISide[])[] = partitioned.value;
  if (pieces.length === 0) return { ...partitioned, value: () => () => undefined };
  const inverse: IAutoMovieQuaternion = inverseQuaternion(face.rotation);
  const axis: IAutoMovieVector3 = scaleVector3(column, 1 / column.y);
  const orthogonal: boolean = axis.x === 0 && axis.z === 0;
  function project(point: IAutoMovieVector3): IAutoMovieVector3 {
    return {
      x: point.x - point.y * axis.x,
      y: 0,
      z: point.z - point.y * axis.z,
    };
  }
  const clips: readonly ReturnType<typeof prepareClipSegment>[] =
    pieces.map(prepareClipSegment);
  const spheres: readonly ReturnType<typeof prepareSphere>[] =
    pieces.map(prepareSphere);
  const polytopes: readonly ReturnType<typeof preparePolytope>[] = pieces.map(
    (sides) => preparePolytope(sides, project),
  );
  const prisms: readonly ReturnType<typeof prepareRoundPrism>[] = pieces.map(
    (sides) => prepareRoundPrism(sides, axis, project),
  );
  return { ...partitioned, value: bind };

  function bind(shape: AutoMovieEnginePhysicsFaceContactTypes.Shape): (
    pose: IAutoMovieRigidTransform,
  ) => AutoMovieEnginePhysicsFaceContactTypes.IContact | undefined {
    const frameAt: ReturnType<typeof preparePhysicalShapeFrame> =
      preparePhysicalShapeFrame(shape);
    const supportAt: ReturnType<typeof prepareSupport> = prepareSupport(shape);
    const loops: readonly (readonly IAutoMovieVector3[])[] | undefined =
      shape.kind === "box"
        ? box(shape.halfExtents)
        : shape.kind === "hull"
          ? readPhysicalShapeHull(shape).faces.map(({ loop }) => loop)
          : undefined;
    const sphereRadiusSquared: number | undefined =
      shape.kind === "sphere" && orthogonal
        ? shape.radius * shape.radius
        : undefined;
    const balls:
      | readonly ((centre: IAutoMovieVector3) => Contact)[]
      | undefined =
      sphereRadiusSquared !== undefined
        ? spheres.map((sphere) => sphere(sphereRadiusSquared))
        : undefined;
    const capsule: ICapsule | undefined =
      shape.kind === "capsule" && shape.halfLength > 0
        ? { halfLength: shape.halfLength, radius: shape.radius }
        : undefined;
    return (pose) => {
      const parent: IAutoMovieRigidTransform = {
        position: rotateVectorQuaternion(
          inverse,
          subtractVector3(pose.position, face.position),
        ),
        rotation: multiplyQuaternion(inverse, pose.rotation),
      };
      const { centre: at, rotation: q } = frameAt(parent);
      const place: ReturnType<typeof AutoMovieEngineRigidTransform.preparePoint> =
        AutoMovieEngineRigidTransform.preparePoint({
          position: at,
          rotation: q,
        });
      const support: AutoMovieEnginePhysicsGjkTypes.Support = supportAt(at, q);
      const bottom: IAutoMovieVector3 = support({ x: 0, y: -1, z: 0 });
      const minimum: IAutoMovieVector3 = project(bottom);
      const ends: readonly [IAutoMovieVector3, IAutoMovieVector3] | undefined =
        capsule === undefined
          ? undefined
          : projectTangent(at, q, capsule, project);
      const placed: readonly (readonly IAutoMovieVector3[])[] | undefined =
        loops?.map((loop) => loop.map(place));
      function read(piece: number): Contact {
        if (placed !== undefined) return polytopes[piece]!(placed);
        if (ends !== undefined) {
          const interval:
            | readonly [IAutoMovieVector3, IAutoMovieVector3]
            | undefined = clips[piece]!(ends[0], ends[1]);
          if (interval !== undefined)
            return {
              point: prepareLerpVector3(
                interval[0],
                interval[1],
              )(0.5),
              clearance: bottom.y,
              ...(distanceVector3(interval[0], interval[1]) > 0
                ? { patch: interval }
                : {}),
            };
        }
        if (
          pieces[piece]!.every(
            (side: ISide): boolean => side.offset(minimum) >= 0,
          )
        )
          return { point: minimum, clearance: bottom.y };
        if (balls !== undefined) return balls[piece]!(at);

        // The columns clipped at height h form a convex prism. The intersection
        // predicate grows monotonically with h, including circular side contact.
        return prisms[piece]!(support, bottom.y, support(UP).y);
      }
      let best: Contact;
      for (let piece: number = 0; piece < pieces.length; ++piece) {
        const candidate: Contact = read(piece);
        if (candidate === undefined) continue;
        if (best === undefined || candidate.clearance < best.clearance)
          best = candidate;
      }
      return best;
    };
  }
}

/** The lowest capsule axis projected once for every piece of the face. */
function projectTangent(
  centre: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
  capsule: ICapsule,
  project: (point: IAutoMovieVector3) => IAutoMovieVector3,
): readonly [IAutoMovieVector3, IAutoMovieVector3] | undefined {
  const tangent: IAutoMovieVector3 = rotateVectorQuaternion(rotation, UP);
  if (!(Math.abs(tangent.y) <= 8 * Number.EPSILON)) return undefined;
  const lowest: IAutoMovieVector3 = { ...centre, y: centre.y - capsule.radius };
  return [
    project(addScaledVector3(lowest, tangent, -capsule.halfLength)),
    project(addScaledVector3(lowest, tangent, capsule.halfLength)),
  ];
}

/** Prepare a solid's support in face space at its placed frame. */
function prepareSupport(
  shape: AutoMovieEnginePhysicsFaceContactTypes.Shape,
): (
  at: IAutoMovieVector3,
  q: IAutoMovieQuaternion,
) => AutoMovieEnginePhysicsGjkTypes.Support {
  if ("id" in shape) {
    const read: ReturnType<typeof prepareReadShapeSupport> =
      prepareReadShapeSupport(shape);
    return (centre, rotation) =>
      read({
        centre,
        rotation,
        inverse: inverseQuaternion(rotation),
      });
  }
  const round: ReturnType<typeof prepareRoundSupport> =
    prepareRoundSupport(shape);
  return round;
}

/** Split a polygon into convex pieces that keep a concave boundary. */
function partition(
  outline: readonly IAutoMovieVector3[],
): IAutoMovieResult<readonly (readonly ISide[])[], IAutoMovieGeometryError, null> {
  const sides: readonly ISide[] = polygon(outline);
  if (
    sides.length !== 0 &&
    sides.every((side: ISide): boolean =>
      outline.every(
        (point: IAutoMovieVector3): boolean =>
          side.offset(point) >=
          -32 * Number.EPSILON * distanceVector3(side.a, point),
      ),
    )
  )
    return { success: true, value: [sides] };
  const points: readonly IAutoMoviePlanarPoint[] = outline.map(
    ({ x, z }: IAutoMovieVector3): IAutoMoviePlanarPoint => ({ x, y: z }),
  );
  const triangles = AutoMovieEngineDrawing.triangulateAutoMoviePolygon(points);
  if (!triangles.success) return triangles;
  const value: ISide[][] = triangles.value
    .map((triangle): ISide[] =>
      polygon(triangle.map((i: number): IAutoMovieVector3 => outline[i]!)),
    )
    .filter((piece: ISide[]): boolean => piece.length !== 0);
  return { ...triangles, value };
}

/** Read nonzero polygon edges, oriented toward the interior. */
function polygon(outline: readonly IAutoMovieVector3[]): ISide[] {
  let twice: number = 0;
  for (let i: number = 0; i < outline.length; ++i) {
    const a: IAutoMovieVector3 = outline[i]!;
    const b: IAutoMovieVector3 = outline[(i + 1) % outline.length]!;
    twice += a.x * b.z - a.z * b.x;
  }
  if (twice === 0) return [];
  const sign: number = Math.sign(twice);
  const result: ISide[] = [];
  for (let i: number = 0; i < outline.length; ++i) {
    const a: IAutoMovieVector3 = { ...outline[i]!, y: 0 };
    const b: IAutoMovieVector3 = {
      ...outline[(i + 1) % outline.length]!,
      y: 0,
    };
    const length: number = Math.hypot(b.x - a.x, b.z - a.z);
    if (length > 0) {
      const inward: IAutoMovieVector3 = {
        x: (sign * (a.z - b.z)) / length,
        y: 0,
        z: (sign * (b.x - a.x)) / length,
      };
      result.push({ a, b, inward, offset: prepareOffset(a, inward) });
    }
  }
  return result;
}

/** Prepare the signed distance inside a side, in metres. */
function prepareOffset(
  a: IAutoMovieVector3,
  inward: IAutoMovieVector3,
): (point: IAutoMovieVector3) => number {
  return (point) =>
    dotVector3(inward, subtractVector3(point, a));
}

/** Clip a tangent segment to the convex face without extending a point hold. */
function prepareClipSegment(
  sides: readonly ISide[],
): (
  a: IAutoMovieVector3,
  b: IAutoMovieVector3,
) => readonly [IAutoMovieVector3, IAutoMovieVector3] | undefined {
  return (a, b) => {
    let from: number = 0;
    let to: number = 1;
    for (const side of sides) {
      const da: number = side.offset(a);
      const db: number = side.offset(b);
      if (da < 0 && db < 0) return undefined;
      if (da < 0) from = Math.max(from, da / (da - db));
      if (db < 0) to = Math.min(to, da / (da - db));
      if (from > to) return undefined;
    }
    const sample = prepareLerpVector3(a, b);
    return [sample(from), sample(to)];
  };
}

/**
 * Prepare a sphere's contact with a convex face piece.
 *
 * The lowest visible witness lies over the face's nearest point.
 */
function prepareSphere(
  sides: readonly ISide[],
): (radiusSquared: number) => (centre: IAutoMovieVector3) => Contact {
  const edges: readonly IAutoMovieVector3[] = sides.map(({ a, b }) =>
    subtractVector3(b, a),
  );
  const squares: readonly number[] = edges.map((edge) =>
    dotVector3(edge, edge),
  );
  return (radiusSquared) => (centre) => {
    let squared: number = Infinity;
    let point: IAutoMovieVector3 | undefined;
    for (const [index, { a }] of sides.entries()) {
      const edge: IAutoMovieVector3 = edges[index]!;
      const u: number = Math.max(
        0,
        Math.min(
          1,
          dotVector3(
            subtractVector3(centre, a),
            edge,
          ) / squares[index]!,
        ),
      );
      const candidate: IAutoMovieVector3 = addScaledVector3(a, edge, u);
      const distance: number =
        (candidate.x - centre.x) ** 2 + (candidate.z - centre.z) ** 2;
      if (distance < squared) {
        squared = distance;
        point = candidate;
      }
    }
    return point === undefined || squared > radiusSquared
      ? undefined
      : { point, clearance: centre.y - Math.sqrt(radiusSquared - squared) };
  };
}

/** Prepare a polytope's contact by clipping its polygons to the face column. */
function preparePolytope(
  sides: readonly ISide[],
  project: (point: IAutoMovieVector3) => IAutoMovieVector3,
): (
  loops: readonly (readonly IAutoMovieVector3[])[],
) => Contact {
  return (loops) => {
    let best: IAutoMovieVector3 | undefined;
    const candidates: IAutoMovieVector3[] = [];
    for (const loop of loops) {
      let clipped: readonly IAutoMovieVector3[] = loop;
      for (const side of sides) {
        const next: IAutoMovieVector3[] = [];
        let previous: IAutoMovieVector3 | undefined = clipped.at(-1);
        if (previous === undefined) break;
        let prior: number = side.offset(project(previous));
        for (const point of clipped) {
          const current: number = side.offset(project(point));
          if ((current < 0 && prior > 0) || (current > 0 && prior < 0))
            next.push(
              prepareLerpVector3(previous, point)(
                prior / (prior - current),
              ),
            );
          if (current >= 0) next.push(point);
          previous = point;
          prior = current;
        }
        clipped = next;
      }
      for (const point of clipped) {
        candidates.push(point);
        if (best === undefined || point.y < best.y) best = point;
      }
    }
    if (best === undefined) return undefined;
    const tolerance: number = 64 * Number.EPSILON * Math.max(1, Math.abs(best.y));
    const coincident = preparePatchCoincidence(tolerance);
    const patch: IAutoMovieVector3[] = [];
    for (const candidate of candidates)
      if (candidate.y - best.y <= tolerance) {
        const point: IAutoMovieVector3 = project(candidate);
        if (
          !patch.some(
            (other: IAutoMovieVector3): boolean => coincident(point, other),
          )
        )
          patch.push(point);
      }
    if (patch.length <= 1) return { point: project(best), clearance: best.y };
    const centre: IAutoMovieVector3 = scaleVector3(
      patch.reduce(
        (total: IAutoMovieVector3, point: IAutoMovieVector3): IAutoMovieVector3 =>
          addVector3(total, point),
        { x: 0, y: 0, z: 0 },
      ),
      1 / patch.length,
    );
    return {
      point: centre,
      clearance: best.y,
      patch,
    };
  };
}

/** Skip the norm unless the squared comparison reaches the rounding band. */
function preparePatchCoincidence(
  radius: number,
): (a: IAutoMovieVector3, b: IAutoMovieVector3) => boolean {
  const bound: number = radius * radius;
  if (bound > 2 ** 1000)
    return (a, b): boolean => distanceVector3(a, b) <= radius;
  const error: number = 4 * Number.EPSILON * bound;
  const low: number = bound - error;
  const high: number = bound + error;
  return (a, b): boolean => {
    const x: number = a.x - b.x;
    const y: number = a.y - b.y;
    const z: number = a.z - b.z;
    const squared: number = x * x + y * y + z * z;
    if (squared < low) return true;
    if (squared > high) return false;
    return distanceVector3(a, b) <= radius;
  };
}

/** Build a box's six axis-aligned face loops before it is posed. */
function box(half: IAutoMovieVector3): IAutoMovieVector3[][] {
  const result: IAutoMovieVector3[][] = [];
  for (const [axis, first, second] of [
    ["x", "y", "z"],
    ["y", "z", "x"],
    ["z", "x", "y"],
  ] as const)
    for (const sign of [-1, 1])
      result.push(
        (
          [
            [1, 1],
            [-1, 1],
            [-1, -1],
            [1, -1],
          ] as const
        ).map(([u, v]): IAutoMovieVector3 => {
          const point: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
          point[axis] = sign * half[axis];
          point[first] = u * half[first];
          point[second] = v * half[second];
          return point;
        }),
      );
  return result;
}

/**
 * Prepare a flat-ended round solid's support.
 *
 * The real circular face and the opposite cap or tip support it.
 */
function prepareRoundSupport(
  shape: Exclude<
    AutoMovieEnginePhysicsFaceContactTypes.Shape,
    IAutoMoviePhysicalShape
  >,
): (
  centre: IAutoMovieVector3,
  rotation: IAutoMovieQuaternion,
) => AutoMovieEnginePhysicsGjkTypes.Support {
  const { height, radius } = shape;
  const cone: boolean = shape.kind === "cone";
  const half: number = height / 2;
  return (centre, rotation) => {
    const inverse: IAutoMovieQuaternion =
      inverseQuaternion(rotation);
    return (direction) => {
      const d: IAutoMovieVector3 = rotateVectorQuaternion(inverse, direction);
      const r: number = Math.hypot(d.x, d.z);
      const p: IAutoMovieVector3 = {
        x: r === 0 ? 0 : (d.x * radius) / r,
        y: d.y >= 0 || cone ? half : -half,
        z: r === 0 ? 0 : (d.z * radius) / r,
      };
      if (cone && d.y * height + r * radius < 0) {
        p.x = 0;
        p.y = -half;
        p.z = 0;
      }
      return addVector3(centre, rotateVectorQuaternion(rotation, p));
    };
  };
}

/** Bracket the first height at which a round solid meets the face prism. */
function prepareRoundPrism(
  sides: readonly ISide[],
  column: IAutoMovieVector3,
  project: (point: IAutoMovieVector3) => IAutoMovieVector3,
): (
  support: AutoMovieEnginePhysicsGjkTypes.Support,
  bottom: number,
  top: number,
) => Contact {
  return (support, bottom, top) => {
    const tolerance: number =
      64 * Number.EPSILON * Math.max(1, Math.abs(bottom), Math.abs(top));
    function intersects(
      height: number,
    ): ReturnType<typeof physicalShapeGjkWitness> {
      return physicalShapeGjkWitness(
        support,
        (direction: IAutoMovieVector3): IAutoMovieVector3 => {
          let point: IAutoMovieVector3 = sides[0]!.a;
          let score: number = dotVector3(point, direction);
          for (const { a } of sides) {
            const next: number = dotVector3(a, direction);
            if (next > score) {
              point = a;
              score = next;
            }
          }
          const y: number =
            dotVector3(direction, column) >= 0
              ? height
              : bottom - tolerance;
          return addScaledVector3(point, column, y);
        },
        tolerance,
      );
    }
    let lo: number = bottom;
    let hi: number = top;
    let found: ReturnType<typeof intersects> = intersects(hi);
    if (found.distance > tolerance) return undefined;
    for (let i: number = 0; i < 52 && hi - lo > tolerance; ++i) {
      const middle: number = (lo + hi) / 2;
      const next: ReturnType<typeof intersects> = intersects(middle);
      if (next.distance > tolerance) lo = middle;
      else {
        hi = middle;
        found = next;
      }
    }
    return { point: project(found.point), clearance: hi };
  };
}

/** One boundary in the face plane and its inward normal. */
interface ISide {
  /** Edge start in the face plane. */
  a: IAutoMovieVector3;
  /** Edge end in the face plane. */
  b: IAutoMovieVector3;
  /** Unit inward direction. */
  inward: IAutoMovieVector3;
  /** Signed distance inside the side, in metres. */
  offset(point: IAutoMovieVector3): number;
}

/** A solid's contact with the face; undefined where they do not meet. */
type Contact = AutoMovieEnginePhysicsFaceContactTypes.IContact | undefined;

/** A capsule with an axis. */
interface ICapsule {
  /** Half the axis length, in metres. */
  halfLength: number;
  /** Radius, in metres. */
  radius: number;
}
