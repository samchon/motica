import type {
  IAutoMovieArticulatedRig,
  IAutoMovieArticulatedRigReader,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieJoint,
  IAutoMovieMotionPose,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieSite,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { IArticulatedRigBinding } from "../articulated-rig/IArticulatedRigBinding";
import { prepareArticulatedRigBinding } from "../articulated-rig/prepareArticulatedRigBinding";
import { prepareArticulatedRigReader } from "../articulated-rig/prepareArticulatedRigReader";
import { admitBodies } from "../entity-admission/admitBodies";
import { admitEffectors } from "../entity-admission/admitEffectors";
import { admitSites } from "../entity-admission/admitSites";
import { admitSlots } from "../entity-admission/admitSlots";
import type { IPlacedPart } from "../entity-reader/IPlacedPart";
import type { IJointRotation } from "./IJointRotation";
import type { IPlacedEntity } from "./IPlacedEntity";
import type { IPlacedFrames } from "./IPlacedFrames";
import { prepareCompose } from "./prepareCompose";
import { prepareReadPlacedJointRotation } from "./prepareReadPlacedJointRotation";

export function preparePlacedEntity<Link extends string, Site extends string>(
  entity: IAutoMovieEntity<Link, Site>,
): IPlacedEntity<Link, Site> {
  // One binding names the links for the rig and for every part below.
  const binding: IArticulatedRigBinding<Link> = prepareArticulatedRigBinding(
    entity.rig,
  );
  const rig: IAutoMovieArticulatedRigReader<Link> =
    prepareArticulatedRigReader(binding);
  const places: ReadonlyMap<Link, number> = binding.places;
  const sheet: readonly IAutoMovieArticulatedRig.IBone<Link>[] =
    entity.rig.bones;
  const readers: readonly (
    | ((q: IAutoMovieQuaternion) => IJointRotation)
    | undefined
  )[] = binding.sheet.map(
    (index: number): ((q: IAutoMovieQuaternion) => IJointRotation) | undefined => {
      const joint: IAutoMovieJoint = sheet[index]!.joint;
      return joint.type === "spherical"
        ? prepareReadPlacedJointRotation(joint)
        : undefined;
    },
  );
  admitBodies(entity.bodies, places);
  const sites: IAutoMovieSite<Link, Site>[] = admitSites(entity.sites, places);
  admitSlots(entity.slots, sites);
  const effectors: IAutoMovieEffector<Link>[] = admitEffectors(
    entity.effectors,
    binding,
  );
  return {
    links: binding.bones,
    places,
    children: binding.children,
    prepareSphericalPath: (parent, chain) => {
      const read = rig.prepareSphericalPath?.(parent, chain);
      if (read === undefined) return undefined;
      const charts: ((rotation: IAutoMovieQuaternion) => IJointRotation)[] = [];
      for (const link of chain) {
        const chart = readers[places.get(link) ?? -1];
        if (chart === undefined) return undefined;
        charts.push(chart);
      }
      return (frame, rotations) => read(frame, charts.map((chart, index) => {
        const rotation = rotations[index];
        return rotation === undefined ? undefined : chart(rotation);
      }));
    },
    sites: sites.map(
      (site: IAutoMovieSite<Link, Site>): IPlacedPart<Site> => ({
        id: site.id,
        at: places.get(site.link) ?? -1,
        compose: prepareCompose({
          position: site.affordance.frame.translation,
          rotation: site.affordance.frame.rotation,
        }),
      }),
    ),
    effectors: effectors.map(
      (effector: IAutoMovieEffector<Link>): IPlacedPart<string> => ({
        id: effector.id,
        at: places.get(effector.link) ?? -1,
        compose: prepareCompose(effector.contact),
      }),
    ),
    demand: (only?: readonly Link[]): IPlacedFrames<Link> => {
      const demand: IAutoMovieArticulatedRigReader.IDemand = rig.demand(only);
      return (
        pose: IAutoMovieMotionPose<Link>,
      ): readonly (IAutoMovieRigidTransform | undefined)[] => {
        const angles: (IJointRotation | undefined)[] = [];
        for (const [link, rotation] of Object.entries(pose.links) as [
          Link,
          IAutoMovieQuaternion | undefined,
        ][]) {
          if (rotation === undefined) continue;
          const at: number = places.get(link) ?? -1;
          const read: ((q: IAutoMovieQuaternion) => IJointRotation) | undefined =
            readers[at];
          if (read === undefined)
            throw new RangeError(`No spherical link ${link} to rotate`);
          angles[at] = read(rotation);
        }
        const travels: (number | undefined)[] = [];
        const order: number[] = [];
        for (const [link, value] of Object.entries(pose.travels) as [
          Link,
          number | undefined,
        ][]) {
          if (value === undefined) continue;
          const at: number = places.get(link) ?? -1;
          if (at < 0)
            throw new RangeError(`No one-axis articulated bone ${link}`);
          travels[at] = value;
          order.push(at);
        }
        const posed: IAutoMovieArticulatedRigReader.IScalarResult = demand.read(
            angles,
            {
              translation: pose.root.position,
              rotation: pose.root.rotation,
              scale: { x: 1, y: 1, z: 1 },
            },
            travels,
            order,
          );
        if (!posed.success) throw new RangeError(posed.errors[0]!.reason);
        return posed.value.map(
            (
              frame: IAutoMovieTransform | undefined,
            ): IAutoMovieRigidTransform | undefined =>
              frame === undefined
                ? undefined
                : { position: frame.translation, rotation: frame.rotation },
          );
      };
    },
  };
}
