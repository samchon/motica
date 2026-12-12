import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineRigidTransform,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanObject,
  IAutoMovieMotionHumanProp,
  IAutoMovieResolvedBone,
  IAutoMovieResolvedBones,
  IAutoMovieSoftAnchor,
  IAutoMovieSoftAnchorBinding,
  IAutoMovieSoftBodyBoundarySample,
  IAutoMovieSoftBodyResolvedCapsule,
  IAutoMovieSoftCollider,
  IAutoMovieSoftColliderBodyCapsule,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ICuffHandoff } from "../human-performance-reading/prepare-human-performance-cuff-handoff/ICuffHandoff";
import {
  prepareHumanPerformanceProp,
} from "../human-performance-reading/prepareHumanPerformanceProp";
import type { IHumanPerformanceState } from "../performance-state/IHumanPerformanceState";
import type {
  HumanSoftBoundaryBoneReader,
} from "./HumanSoftBoundaryBoneReader";
import type {
  IHumanSoftGripAnchor,
} from "./IHumanSoftGripAnchor";

/**
 * Prepare each authored anchor's reader once. Each declaration epoch binds its
 * remaining authored anchors, and each step reads them with its grip windows.
 */
export function prepareHumanPerformanceSoftBoundary(
  state: IHumanPerformanceState,
  domain: IAutoMovieMotionHumanProp.ISoftDomain,
  bones: HumanSoftBoundaryBoneReader,
  dt: number,
  spans: readonly IAutoMovieMotionHumanObject.ISpanEnds[] | undefined,
  handoff: ICuffHandoff | undefined,
): (
  declared: readonly IAutoMovieSoftAnchor[],
) => (
  k: number,
  active: readonly IHumanSoftGripAnchor[],
) => IAutoMovieSoftBodyBoundarySample {
  const capsules: readonly ICapsule[] = domain.colliders
    .filter(
      (c: IAutoMovieSoftCollider): c is IAutoMovieSoftColliderBodyCapsule =>
        c.kind === "body-capsule",
    )
    .map(
      (c: IAutoMovieSoftColliderBodyCapsule): ICapsule => ({
        id: c.id,
        radius: c.capsule.radius,
        read: bones(c.actor),
        from: AutoMovieEngineBoneIndex[c.capsule.from],
        to: AutoMovieEngineBoneIndex[c.capsule.to],
      }),
    );
  const skin: ((k: number) => IAutoMovieResolvedBones) | undefined =
    !("lattice" in domain) || domain.skin === undefined || domain.skin === null
      ? undefined
      : bones(domain.skin.actor);
  // A step's fixed boundary and each anchor's point are pure reads by time,
  // so a re-solved step reads them again rather than recalling them.
  const base = (k: number): IAutoMovieSoftBodyBoundarySample => ({
    step: k,
    anchors: [],
    capsules: capsules.map(
      ({
        id,
        radius,
        read,
        from,
        to,
      }: ICapsule): IAutoMovieSoftBodyResolvedCapsule => {
        const placedBones: IAutoMovieResolvedBones = read(k);
        return {
          id,
          from: { ...placedBones[from]!.worldPosition },
          to: { ...placedBones[to]!.worldPosition },
          radius,
        };
      },
    ),
    ...(skin === undefined
      ? {}
      : {
          bones: skin(k).filter(
            (bone: IAutoMovieResolvedBone | undefined) => bone !== undefined,
          ),
        }),
  });
  // Every declared list keeps a subset of the domain's authored anchors, so
  // each bound anchor's reader is prepared once, here.
  const authored: ReadonlyMap<IAutoMovieSoftAnchor, Anchored> = new Map(
    domain.anchors.flatMap(
      (anchor: IAutoMovieSoftAnchor): [IAutoMovieSoftAnchor, Anchored][] =>
        anchor.binding === undefined
          ? []
          : [
              [
                anchor,
                prepareHandedAnchor(
                  anchor.particle,
                  prepareAnchor(
                    state,
                    domain,
                    bones,
                    anchor.particle,
                    anchor.binding,
                  ),
                ),
              ],
            ],
    ),
  );
  function prepareHandedAnchor(particle: number, prior: Anchored): Anchored {
    const target: IAutoMovieVector3 | undefined = handoff?.targets.get(
      particle,
    );
    if (target === undefined || handoff === undefined) return prior;
    const placed: IPlaced = { particle, position: target };
    return (k, t, spanEnds) =>
      k < handoff.step
        ? prior(k, t, spanEnds)
        : handoff.velocity === undefined || k === handoff.step
          ? placed
          : {
              particle,
              position: AutoMovieEngineVector3.add(
                target,
                AutoMovieEngineVector3.scale(
                  handoff.velocity,
                  (k - handoff.step) * dt,
                ),
              ),
            };
  }
  return (declared) => {
    const anchors: Anchored[] = declared.flatMap(
      (anchor: IAutoMovieSoftAnchor): Anchored[] =>
        anchor.binding === undefined ? [] : [authored.get(anchor)!],
    );
    return (k, active): IAutoMovieSoftBodyBoundarySample => {
      if (anchors.length === 0 && active.length === 0) return base(k);
      const t: number = k * dt;
      const resolved: IAutoMovieSoftBodyBoundarySample["anchors"][number][] = [];
      const released: number[] = [];
      for (const anchor of anchors) {
        const { particle, position } = anchor(k, t, spans?.[k]);
        if (position === undefined) released.push(particle);
        else resolved.push({ particle, position });
      }
      for (const { particle, place } of active)
        resolved.push({ particle, position: place(k) });
      return {
        ...base(k),
        anchors: resolved,
        ...(released.length === 0 ? {} : { released }),
      };
    };
  };
}

/** An authored moving anchor's world point at each step. */
function prepareAnchor(
  state: IHumanPerformanceState,
  domain: IAutoMovieMotionHumanProp.ISoftDomain,
  bones: HumanSoftBoundaryBoneReader,
  particle: number,
  binding: IAutoMovieSoftAnchorBinding,
): Anchored {
  if (binding.kind === "node") {
    const first: boolean = particle === 0;
    const last: boolean =
      "lattice" in domain && particle === domain.lattice.rows - 1;
    const displayed: ReturnType<typeof prepareHumanPerformanceProp> =
      prepareHumanPerformanceProp(state, binding.node);
    return (
      _k: number,
      t: number,
      spanEnds: IAutoMovieMotionHumanObject.ISpanEnds | undefined,
    ): IPlaced => ({
      particle,
      position:
        (first ? spanEnds?.from : last ? spanEnds?.to : undefined) ??
        AutoMovieEngineRigidTransform.preparePoint(displayed(t))(binding.offset),
    });
  }
  const read: (k: number) => IAutoMovieResolvedBones = bones(binding.actor);
  const index: number = AutoMovieEngineBoneIndex[binding.bone];
  return (k: number): IPlaced => {
    const bone: IAutoMovieResolvedBone = read(k)[index]!;
    return {
      particle,
      position: AutoMovieEngineVector3.add(
        bone.worldPosition,
        AutoMovieEngineQuaternion.rotateVector(
          bone.worldRotation,
          binding.offset,
        ),
      ),
    };
  };
}

/**
 * A moving anchor at a step, with its film second and the span's ends at it.
 */
type Anchored = (
  k: number,
  t: number,
  spanEnds: IAutoMovieMotionHumanObject.ISpanEnds | undefined,
) => IPlaced;

/**
 * An anchor's particle and its world point; none where no grip holds it.
 */
interface IPlaced {
  /** The particle. */
  particle: number;

  /** The world point. */
  position: IAutoMovieVector3 | undefined;
}

/**
 * A body capsule between two bones.
 */
interface ICapsule {
  /** Its id. */
  id: string;

  /** Its radius, metres. */
  radius: number;

  /** Its person's bones by step. */
  read: (k: number) => IAutoMovieResolvedBones;

  /** The first bone's index. */
  from: number;

  /** The second bone's index. */
  to: number;
}
