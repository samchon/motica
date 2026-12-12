import {
  AutoMovieEnginePhysics,
  AutoMovieEngineVector3,
  type AutoMovieEnginePhysicsGjkTypes,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieMotionHumanAuditTangleModel,
  IAutoMoviePhysicalShapePairContact,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { HumanArmSegment } from "../../arm-shape/HumanArmSegment";
import {
  preparePlacedHumanArmColliders,
  type IPlacedHumanArmColliders,
} from "../../arm-shape/HumanArmShapes";
import { prepareHumanArmShapeBoxDistance } from "../../arm-shape/prepareHumanArmShapeBoxDistance";
import { HUMAN_ARM_TRAJECTORY_DEPTH } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_DEPTH";
import { prepareHumanLinkCertificateCertify } from "../../limb-chain-placement/prepareHumanLinkCertificateCertify";
import type { HumanArmTrajectoryBox } from "../clearance/HumanArmTrajectoryBox";
import { HumanArmTrajectoryShapeOwners } from "../clearance/HumanArmTrajectoryShapeOwners";
import type { HumanArmTrajectoryShapeOwnersOwner } from "../clearance/HumanArmTrajectoryShapeOwnersOwner";
import { emptyHumanArmTrajectoryBox } from "../clearance/emptyHumanArmTrajectoryBox";
import { humanArmTrajectoryBoxGap } from "../clearance/humanArmTrajectoryBoxGap";
import { humanArmTrajectoryShapeBox } from "../clearance/humanArmTrajectoryShapeBox";
import { includeHumanArmTrajectoryBall } from "../clearance/includeHumanArmTrajectoryBall";
import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import { HUMAN_ARM_TRAJECTORY_REACH } from "../kinematics/HUMAN_ARM_TRAJECTORY_REACH";
import type { HumanArmPart } from "../kinematics/HumanArmPart";
import { prepareReachesHumanArmCluster } from "../kinematics/prepareReachesHumanArmCluster";
import type { IHumanArmExcess } from "../solver/IHumanArmExcess";
import type { IHumanArmTrajectoryClustersCluster } from "../solver/IHumanArmTrajectoryClustersCluster";
import { readHumanArmExcessBucket } from "../solver/readHumanArmExcessBucket";
import type { BodyContacts } from "./BodyContacts";
import type { IClusterPart } from "./IClusterPart";
import type { IEmbedded as IHumanArmTrajectoryOverlapEmbedded } from "./IEmbedded";
import type { IReverseFrame } from "./IReverseFrame";
import { OWNERS } from "./OWNERS";
import { boundsOf } from "./boundsOf";
import { indexOf } from "./indexOf";
import { keep } from "./keep";
import { note } from "./note";
import { noteExact } from "./noteExact";
import { partOf } from "./partOf";
import { prepareBodyContacts } from "./prepareBodyContacts";
import { prepareCentres } from "./prepareCentres";
import { prepareExact as humanArmTrajectoryOverlapPrepareExact } from "./prepareExact";
import { prepareReverseFrame } from "./prepareReverseFrame";

/*
 * Collision pairs against moving arm colliders: the two solved arms against
 * each other, the body's corners inside an arm, and the external solids read
 * exactly against it.
 * HumanArmTrajectoryPairs exposes these readings alongside the forward pairs.
 */

/**
 * Prepare each part's deepest corner inside the arm's colliders at a waypoint.
 *
 * Each body or external part also gets the signed solid contact where the
 * audit reads it. An own-body face can pass through an arm between its
 * probes, so both probe directions and the signed solid excess keep the same
 * audit reference. An own-body part is read against an arm shape first as one
 * link pair (`HumanAuditModel.certify`), with boxes separating disjoint pairs
 * before GJK. A pair certified clear past the cut stays unread with that
 * bound; the rest read their corners, each bounded first as
 * `HumanArmTrajectoryPairs.deepest` bounds its probes.
 *
 * @param c The context.
 * @param a The arm.
 * @param cut How far short of its bound a pair may be left unread,
 *   millimetres (`HumanArmTrajectoryPairs.CUT` where the reading's users need
 *   no more; negative, how little past it, for a reader that refuses only
 *   past a slack); every pair in reach is read when absent.
 * @returns The preparation by the waypoint, whose reader gives the pairs by
 *   body part and arm shape at the arm placed there. Its `excess` receives
 *   every bound the reading settles a corner or a solid by
 *   (`IHumanArmExcess`).
 */
export function prepareEmbedded(
  c: IHumanArmTrajectoryModelContext,
  a: number,
  cut: number = Infinity,
): (
  k: number,
) => (
  placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
  excess?: IHumanArmExcess,
  existing?: IPlacedHumanArmColliders,
) => IHumanArmTrajectoryOverlapEmbedded[] {
  const model: IAutoMovieMotionHumanAuditTangleModel.IModel =
    c.setups[a]!.body.tangle;
  const bodyContactAt: ReturnType<typeof prepareBodyContacts> =
    prepareBodyContacts(c, a);
  const floor: number = cut / 1000;
  const certifies: boolean = floor < Infinity;
  const solidAt: (k: number) => (index: number) => boolean = humanArmTrajectoryOverlapPrepareExact(
    c,
    a,
  );
  // Each segment's bucket of the margin (`excess`).
  const buckets: readonly number[] = OWNERS.map(
    (owner: HumanArmSegment): number => readHumanArmExcessBucket(a, owner),
  );
  return (
    k: number,
  ): ((
    placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
    excess?: IHumanArmExcess,
    existing?: IPlacedHumanArmColliders,
  ) => IHumanArmTrajectoryOverlapEmbedded[]) => {
    const frame: IAutoMovieMotionHumanArmGeometry.IFrame = c.frames[a]![k]!;
    const place: (
      placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
    ) => IPlacedHumanArmColliders =
      preparePlacedHumanArmColliders(frame);
    const owners: readonly HumanArmTrajectoryShapeOwnersOwner[] =
      HumanArmTrajectoryShapeOwners(frame.colliders);
    const segments: readonly number[] = owners.map(indexOf);
    const own: readonly HumanArmPart[] = owners.map(partOf);
    // Each shape's bucket of the margin (`excess`): its segment's.
    const held: readonly number[] = segments.map(
      (segment: number): number => buckets[segment]!,
    );
    const bounds: readonly IAutoMovieMotionHumanArmGeometry.IFrameBoundsEntry[] =
      boundsOf(frame);
    const centresAt: (
      placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
    ) => readonly IAutoMovieVector3[] = prepareCentres(frame);
    const exact: (index: number) => boolean = solidAt(k);
    // Each arm shape's collider.
    const colliders: readonly IAutoMovieMotionHumanArmGeometry.IFrameCollider[] =
      frame.colliders.flatMap((collider) =>
        collider.shapes.map(() => collider),
      );
    // Each external solid's convex distance to each of the arm's shapes.
    const contacts: readonly (
      | readonly ReturnType<
          typeof AutoMovieEnginePhysics.prepareShapePairContact
        >[]
      | undefined
    )[] = frame.shapes.map(
      (
        s: IAutoMovieMotionHumanArmGeometry.IShape,
        index: number,
      ):
        | readonly ReturnType<
            typeof AutoMovieEnginePhysics.prepareShapePairContact
          >[]
        | undefined =>
        exact(index)
          ? frame.colliders.flatMap((collider) =>
              collider.shapes.map((armShape) =>
                AutoMovieEnginePhysics.prepareShapePairContact(
                  s.shape,
                  armShape,
                ),
              ),
            )
          : undefined,
    );
    // How deep each arm shape may sink into each solid pressed under it.
    const pressed: readonly (readonly number[])[] = frame.shapes.map((s) =>
      colliders.map((collider) =>
        s.pressed !== undefined &&
        s.pressed.bones.some((bone) => bone === collider.bone)
          ? -s.pressed.depth
          : 0,
      ),
    );
    // One row of pairs for each of the frame's obstacle parts.
    let rows: number = 0;
    for (const { part } of frame.body) rows = Math.max(rows, part + 1);
    for (const { part } of frame.shapes) rows = Math.max(rows, part + 1);
    const fixed: IReverseFrame = prepareReverseFrame(frame);
    const bodyContacts: BodyContacts = bodyContactAt(k);
    const exterior: readonly (HumanArmTrajectoryBox | undefined)[] =
      frame.shapes.map((s, i) =>
        certifies && exact(i) ? humanArmTrajectoryShapeBox(s) : undefined,
      );
    const parts: readonly IClusterPart[] = fixed.clusters.map(
      (cluster): IClusterPart => {
        const part: number = frame.body[cluster.start]!.part;
        const modelled: boolean = certifies && part < model.parts.length;
        const offset: number = modelled ? model.parts[part]!.offset : 0;
        const bounds: HumanArmTrajectoryBox = emptyHumanArmTrajectoryBox();
        if (certifies)
          for (let i: number = cluster.start; i < cluster.end; ++i)
            includeHumanArmTrajectoryBall(bounds, frame.body[i]!.point, 0);
        return {
          part,
          offset,
          bounds,
          certify: prepareHumanLinkCertificateCertify(offset),
          related: colliders.map(
            (collider) => frame.related[part]?.[collider.part] === true,
          ),
          shapes: modelled
            ? frame.shapes.flatMap((shape: IAutoMovieMotionHumanArmGeometry.IShape): IClusterPart["shapes"] =>
                shape.part === part
                  ? [c.fixedSolid(shape)]
                  : [],
              )
            : [],
        };
      },
    );
    return (
      placed: IAutoMovieMotionHumanArmGeometry.IPlaced,
      excess?: IHumanArmExcess,
      existing?: IPlacedHumanArmColliders,
    ): IHumanArmTrajectoryOverlapEmbedded[] => {
      const out: IHumanArmTrajectoryOverlapEmbedded[] = [];
      const colliding: IPlacedHumanArmColliders = existing ?? place(placed);
      const mine: readonly IAutoMovieMotionHumanArmGeometry.IShape[] =
        colliding.shapes;
      // Where each obstacle part's pair with each of the arm's shapes lies
      // in `out`, -1 for none yet.
      const width: number = mine.length;
      const places: Int32Array = new Int32Array(rows * width).fill(-1);
      const boundsAt: (HumanArmTrajectoryBox | undefined)[] = [];
      function shapeBounds(j: number): HumanArmTrajectoryBox {
        return (boundsAt[j] ??= humanArmTrajectoryShapeBox(mine[j]!));
      }
      bodyContacts(mine, shapeBounds, out, excess);
      const boxes: ((point: IAutoMovieVector3) => number)[] = mine.map(
        (shape) => prepareHumanArmShapeBoxDistance(shape),
      );
      // Each segment's sphere screens the corners before its shapes.
      const centres: readonly IAutoMovieVector3[] = centresAt(placed);
      function visit(
    corner: IAutoMovieMotionHumanArmGeometry.IFrame["body"][number],
    i: number,
    part: IClusterPart,
    certificate: (index: number) => number,
  ): void {
        const gap: readonly number[] = centres.map(
      (centre: IAutoMovieVector3, o: number): number =>
        AutoMovieEngineVector3.length(
          AutoMovieEngineVector3.subtract(corner.point, centre),
        ) - bounds[o]!.radius,
    );
        const close: readonly boolean[] = gap.map(
          (apart: number): boolean => apart < HUMAN_ARM_TRAJECTORY_REACH,
        );
    // A segment's sphere screens its probes, not its shapes: a shape
    // stands off the corner by the sphere's gap less how far the segment's
    // shapes reach past its sphere.
        if (excess !== undefined)
      for (let o: number = 0; o < OWNERS.length; ++o)
        if (!close[o])
          note(
            excess,
            buckets[o]!,
            -1000 * (gap[o]! - fixed.overhang[o]!),
          );
        if (!close[0] && !close[1] && !close[2]) return;
        const row: number = part.part * width;
        mine.forEach(
      (shape: IAutoMovieMotionHumanArmGeometry.IShape, j: number): void => {
        if (!close[segments[j]!]) return;
        const apart: number =
          AutoMovieEngineVector3.length(
            AutoMovieEngineVector3.subtract(corner.point, shape.centre),
          ) - shape.radius;
        if (apart >= HUMAN_ARM_TRAJECTORY_REACH) {
          note(excess, held[j]!, -1000 * apart);
          return;
        }
        if (part.related[j]) return;
        const rested: boolean = c.lying(a, k, own[j]!, corner.bone);

        const least: number = rested ? -Infinity : certificate(j);
        if (least > floor) {
          if (places[row + j]! < 0)
            keep(out, places, row + j, {
              corner: i,
              point: corner.point,
              shape,
              index: j,
              owner: owners[j]!,
              bone: corner.bone,
              short: -1000 * least,
              rested: false,
            });
          note(
            excess,
            held[j]!,
            -1000 * Math.max(least, apart),
          );
          return;
        }
        const known: IHumanArmTrajectoryOverlapEmbedded | undefined = out[places[row + j]!];
        const allowance: number = c.inside(a, k, i, j);

        // Bounded as `deepest`: the bounding sphere and the hull's box
        // bound the distance from below, and a corner they show no deeper
        // than the pair's deepest so far is not read exactly.
        const bound: number =
          1000 * (allowance - Math.max(apart, boxes[j]!(corner.point)));
        if (known !== undefined && bound <= known.short) return;
        if (bound < -cut && !rested) {
          note(excess, held[j]!, bound);
          if (known === undefined)
            keep(out, places, row + j, {
              corner: i,
              point: corner.point,
              shape,
              index: j,
              owner: owners[j]!,
              bone: corner.bone,
              short: bound,
              rested: false,
            });
          return;
        }
        const distance: number =
          colliding.distance(j)(corner.point, corner.point);
        const short: number = 1000 * (allowance - distance);
        noteExact(excess, held[j]!, short, distance);
        if (known === undefined || short > known.short) {
          keep(out, places, row + j, {
            corner: i,
            point: corner.point,
            shape,
            index: j,
            owner: owners[j]!,
            bone: corner.bone,
            short,
            rested,
          });
        }
      },
    );
      }

  // Each external solid the arm does not rest on, read exactly against each
  // of the arm's shapes by the two solids' convex distance
  // (`AutoMovieEnginePhysics.shapePairContact`, GJK and its penetration
  // depth), with no corner to pass between: the pair keeps its deepest
  // solid of the part. A rigid solid keeps its exact surface; another may
  // take a skin's depth, none where the segment is declared to lie on it;
  // a part the segment declares pressed on it (a pinch's pads on the
  // support under a small item) may sink to its declared depth either way.
      frame.shapes.forEach(
    (s: IAutoMovieMotionHumanArmGeometry.IShape, index: number): void => {
      if (!exact(index)) return;
      const row: number = s.part * width;
      mine.forEach(
        (shape: IAutoMovieMotionHumanArmGeometry.IShape, j: number): void => {
          const apart: number =
            AutoMovieEngineVector3.distance(s.centre, shape.centre) -
            s.radius -
            shape.radius;
          if (apart >= HUMAN_ARM_TRAJECTORY_REACH) {
            note(excess, held[j]!, -1000 * apart);
            return;
          }
          const rested: boolean = c.lying(a, k, own[j]!, s.bone);
          const onTarget: boolean = own[j] === "lowerArm" && frame.resting.includes(s.part);
          const allowance: number = Math.min(
            s.rigid === true || rested || onTarget ? 0 : -HUMAN_ARM_TRAJECTORY_DEPTH,
            pressed[index]![j]!,
          );
          const known: IHumanArmTrajectoryOverlapEmbedded | undefined = out[places[row + j]!];
          const corner: number = frame.body.length + index;

          // The bounding spheres bound the distance from below, as the
          // corners' screen does.
          const fixedBox: HumanArmTrajectoryBox | undefined = exterior[index];
          const boxed: number = fixedBox === undefined
            ? -Infinity
            : humanArmTrajectoryBoxGap(fixedBox, shapeBounds(j));
          const distance: number = boxed > 0 ? Math.max(boxed, apart) : apart;
          const bound: number = 1000 * (allowance - distance);
          if (known !== undefined && bound <= known.short) return;
          if (bound < -cut && !rested) {
            note(excess, held[j]!, bound);
            if (known === undefined)
              keep(out, places, row + j, {
                corner,
                point: s.centre,
                shape,
                index: j,
                owner: owners[j]!,
                bone: s.bone,
                short: bound,
                rested: false,
              });
            return;
          }
          const contact: IAutoMoviePhysicalShapePairContact = contacts[
            index
          ]![j]!(s.pose, shape.pose);
          const short: number = 1000 * (allowance - contact.distance);
          noteExact(excess, held[j]!, short, contact.distance);
          if (known === undefined || short > known.short)
            keep(out, places, row + j, {
              corner,
              point: contact.pointA,
              shape,
              index: j,
              owner: owners[j]!,
              bone: s.bone,
              short,
              rested,
            });
        },
      );
    },
  );

  // A part's corners all lie within its cluster's sphere, so a cluster
  // whose sphere lies past the reach of every segment's sphere holds no
  // corner any segment's screen keeps (the triangle inequality), and its
  // corners are not read one by one: the bounding-volume hierarchy's
  // first level. The clusters run over the corners in their order, so the
  // corners read and the pairs found are those of a reading of each.
      fixed.clusters.forEach(
        (
          cluster: IHumanArmTrajectoryClustersCluster,
          index: number,
        ): void => {
          const reaches: ReturnType<typeof prepareReachesHumanArmCluster> =
            fixed.reaches[index]!;
          if (
            centres.every(
              (centre: IAutoMovieVector3, o: number): boolean =>
                !reaches(centre, bounds[o]!.radius),
            )
          ) {
            // Every corner of the cluster stands at least its sphere's gap
            // from each segment's sphere, less the segment's shapes'
            // overhang.
            if (excess !== undefined)
              for (let o: number = 0; o < OWNERS.length; ++o)
                note(
                  excess,
                  buckets[o]!,
                  -1000 *
                    (AutoMovieEngineVector3.distance(
                      cluster.centre,
                      centres[o]!,
                    ) -
                      cluster.radius -
                      bounds[o]!.radius -
                      fixed.overhang[o]!),
                );
            return;
          }
          const part: IClusterPart = parts[index]!;
          // A solid certificate is shared by the cluster's corners, but
          // only corners admitted by the screens and outside a declared
          // rest can consume it.
          let body: readonly AutoMovieEnginePhysicsGjkTypes.ISolid[] | undefined;
          const certificates: number[] = [];
          function certificate(j: number): number {
            if (part.shapes.length === 0) return -Infinity;
            const cached: number | undefined = certificates[j];
            if (cached !== undefined) return cached;
            const shape: IAutoMovieMotionHumanArmGeometry.IShape = mine[j]!;
            if (!reaches(shape.centre, shape.radius))
              return (certificates[j] = -Infinity);
            const gap: number = humanArmTrajectoryBoxGap(
              part.bounds,
              shapeBounds(j),
            );
            if (gap > Math.max(0, floor)) return (certificates[j] = gap);
            body ??= part.shapes.map((solid) => solid());
            const arm: AutoMovieEnginePhysicsGjkTypes.ISolid = colliding.solid(j);
            return (certificates[j] = Math.min(
              ...body.map((solid) => part.certify([arm], solid, floor)),
            ));
          }
          for (let i: number = cluster.start; i < cluster.end; ++i)
            visit(frame.body[i]!, i, part, certificate);
        },
      );
      return out;
    };
  };
}
