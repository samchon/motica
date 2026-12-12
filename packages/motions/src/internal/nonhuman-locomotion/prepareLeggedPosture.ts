import {
  AutoMovieEngineEntity,
  AutoMovieEngineMath,
  AutoMovieEngineMotionGroundFit,
  AutoMovieEngineMotionKeyCurve,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieArticulatedRig,
  IAutoMovieEffector,
  IAutoMovieEntity,
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionLegged,
  IAutoMovieMotionPose,
  IAutoMovieQuaternion,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";
import type { ILeggedPosePreparation } from "./ILeggedPosePreparation";

import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IPostureFoot } from "./IPostureFoot";
import type { IPostureFootKey } from "./IPostureFootKey";
import type { IPostureLimbReader } from "./IPostureLimbReader";
import type { IPosturePlacedFoot } from "./IPosturePlacedFoot";
import { FACE_DOWN } from "./prepareLeggedPosture-operations/FACE_DOWN";
import type { IPostureLink } from "./prepareLeggedPosture-operations/IPostureLink";
import type { Shake } from "./prepareLeggedPosture-operations/Shake";
import { prepareShakes } from "./prepareLeggedPosture-operations/prepareShakes";
import { prepareLeggedPostureLimb } from "./prepareLeggedPostureLimb";
import { prepareLeggedPostureLimbCurves } from "./prepareLeggedPostureLimbCurves";
import { refuseLeggedPosture } from "./refuseLeggedPosture";

/** Prepare each key and each held contact before returning the pose reader. */
export function prepareLeggedPosture<
  Gait extends string,
  Effector extends string,
  Link extends string,
>(
  props: IAutoMovieMotionLegged.IPose<Gait, Effector, Link>,
): ILeggedPosePreparation<Link> {
  const { entity, keys, ground } = props;
  if (keys.length < 2)
    return refuseLeggedPosture("keys", keys.length, "Give at least two posture keys.");
  const typeAt: (i: number) => "pass" | "stop" = (i: number): "pass" | "stop" =>
    keys[i]!.stop === true ? "stop" : "pass";
  for (const [i, key] of keys.entries()) {
    if (i > 0 && key.time <= keys[i - 1]!.time)
      return refuseLeggedPosture(
        `keys[${i}].time`,
        key.time,
        "Order the posture keys by strictly increasing film seconds.",
      );
    if (key.posture !== "stand" && key.posture !== "sit")
      return refuseLeggedPosture(
        `keys[${i}].posture`,
        key.posture,
        "Give a stand or a sit with reachable supports.",
      );
  }
  let admitted: IAutoMovieEntity.IPrepared<Link, string>;
  try {
    admitted = AutoMovieEngineEntity.prepare(entity);
  } catch (error) {
    return refuseLeggedPosture(
      "entity",
      entity.id,
      "Give an admitted entity.",
      String(error),
    );
  }
  const rest: IAutoMovieEntity.IPosed<Link, string> = admitted.pose({
    root: ORIGIN,
    links: {},
    travels: {},
  });
  const bones: Partial<Record<Link, IAutoMovieArticulatedRig.IBone<Link>>> = {};
  for (const bone of admitted.entity.rig.bones) bones[bone.bone] = bone;
  const feet: IPostureFoot<Effector, Link>[] = [];
  const fore: IAutoMovieVector3[] = [];
  for (const limb of props.table.limbs) {
    const effector: IAutoMovieEffector<Link> | undefined =
      admitted.entity.effectors.find(
        (candidate: IAutoMovieEffector<Link>): boolean =>
          candidate.id === limb.effector,
      );
    if (
      effector === undefined ||
      effector.chain.length === 0 ||
      feet.some((foot: IPostureFoot<Effector, Link>): boolean => foot.id === limb.effector)
    )
      return refuseLeggedPosture(
        "entity.effectors", limb.effector, "Bind each foot to its own rig chain.",
      );
    feet.push({
      id: limb.effector,
      effector,
      pair: limb.pair,
      side: limb.side,
    });
    if (limb.pair === "fore")
      fore.push(rest.links[effector.chain[0]!].position);
  }
  if (feet.length !== 4 || fore.length !== 2)
    return refuseLeggedPosture("table.limbs", props.table.limbs, "Give two fore feet and two hind feet.");
  for (const [i, key] of keys.entries()) {
    const plants: readonly Effector[] | undefined = key.planted;
    if (plants === undefined) continue;
    const invalid: Effector | undefined = plants.find(
      (id: Effector, j: number): boolean =>
        plants.indexOf(id) !== j ||
        feet.every((foot: IPostureFoot<Effector, Link>): boolean => foot.id !== id),
    );
    if (invalid !== undefined)
      return refuseLeggedPosture(
        `keys[${i}].planted`, invalid, "Name each planting foot once as the gait table names it.",
      );
  }
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    AutoMovieEngineVector3.add(fore[0]!, fore[1]!),
    0.5,
  );
  const sits: boolean = keys.some(
    (key: IAutoMovieMotionLegged.IPoseKey<Effector, Link>): boolean =>
      key.posture === "sit",
  );
  const pelvis: IAutoMovieEffector<Link> | undefined = sits
    ? admitted.entity.effectors.find(
        (effector: IAutoMovieEffector<Link>): boolean => effector.kind === "pelvis",
      )
    : undefined;
  if (sits && pelvis === undefined)
    return refuseLeggedPosture(
      "entity.effectors", "pelvis", "Declare the pelvis contact where the haunches bear a sit.",
    );
  const seat: IAutoMovieRigidTransform | undefined =
    pelvis === undefined ? undefined : rest.effectors[pelvis.id];
  const tilt: IAutoMovieQuaternion = seat === undefined
    ? ORIGIN.rotation
    : AutoMovieEngineMath.rotationBetween(
        AutoMovieEngineQuaternion.rotateVector(seat.rotation, {
          x: 0,
          y: 1,
          z: 0,
        }),
        { x: 0, y: -1, z: 0 },
      );
  const seatLinks: Link[] = [];
  if (pelvis !== undefined)
    for (let link: Link | null = pelvis.link; link !== null; link = bones[link]!.parent)
      seatLinks.push(link);

  const floor: number = Math.min(
    ...feet.map((foot: IPostureFoot<Effector, Link>): number =>
      rest.effectors[foot.id]!.position.y,
    ),
  );
  const height: (x: number, z: number) => number =
    ground === undefined ? (): number => floor : ground.height.bind(ground);
  const plants: IPosturePlacedFoot<Effector, Link>[] = [];
  try {
    for (const foot of feet) {
      const contact: IAutoMovieRigidTransform = rest.effectors[foot.id]!;
      const { x, z } = contact.position;
      const paired = ground?.sample?.(x, z);
      const normal: IAutoMovieVector3 | null | undefined =
        paired === undefined ? ground?.normal?.(x, z) : paired.normal;
      const position: IAutoMovieVector3 = {
        x,
        y: paired?.height ?? height(x, z),
        z,
      };
      let rotation: IAutoMovieQuaternion = rest.links[foot.effector.link].rotation;
      if (normal !== undefined && normal !== null) {
        const forward: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
          contact.rotation,
          { x: 0, y: 0, z: 1 },
        );
        const aligned: IAutoMovieQuaternion = AutoMovieEngineMotionGroundFit.orientation(
          (Math.atan2(forward.x, forward.z) * 180) / Math.PI,
          normal,
        );
        const sameSide: IAutoMovieQuaternion =
          AutoMovieEngineQuaternion.rotateVectorY(contact.rotation, { x: 0, y: 1, z: 0 }) < 0
            ? AutoMovieEngineQuaternion.multiply(aligned, FACE_DOWN)
            : aligned;
        rotation = AutoMovieEngineQuaternion.multiply(
          sameSide, AutoMovieEngineQuaternion.inverse(foot.effector.contact.rotation),
        );
      }
      plants.push({ ...foot, position, rotation });
    }
  } catch (error) {
    return refuseLeggedPosture(
      "ground",
      ground,
      "Give an upward ground normal.",
      String(error),
    );
  }
  const standing: number = plants.reduce(
    (sum: number, foot: IPosturePlacedFoot<Effector, Link>): number =>
      sum + foot.position.y - rest.effectors[foot.id]!.position.y,
    0,
  ) / plants.length;
  let seated: number = standing;
  if (seat !== undefined) {
    const moved: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      pivot,
      AutoMovieEngineQuaternion.rotateVector(
        tilt,
        AutoMovieEngineVector3.subtract(seat.position, pivot),
      ),
    );
    try {
      seated = height(moved.x, moved.z) - moved.y;
    } catch (error) {
      return refuseLeggedPosture(
        "ground",
        moved,
        "Give the ground height under the seated pelvis.",
        String(error),
      );
    }
  }

  function rootAt(rotation: IAutoMovieQuaternion, elevation: number): IAutoMovieRigidTransform {
    const position: IAutoMovieVector3 = AutoMovieEngineVector3.subtract(
      pivot,
      AutoMovieEngineQuaternion.rotateVector(rotation, pivot),
    );
    return { position: { ...position, y: position.y + elevation }, rotation };
  }
  const toRotation: ReturnType<typeof AutoMovieEngineQuaternion.prepareFromEuler> =
    AutoMovieEngineQuaternion.prepareFromEuler();
  const authored: Record<string, true> = {};
  const samples: IPostureFootKey<Effector, Link>[] = [];
  const rootKeys: AutoMovieEngineMotionKeyCurve.IRotationKey[] = [];
  const levelKeys: AutoMovieEngineMotionKeyCurve.IKey[] = [];
  for (const [i, key] of keys.entries()) {
    const rotation: IAutoMovieQuaternion = key.posture === "sit"
      ? tilt
      : ORIGIN.rotation;
    const level: number = key.posture === "sit" ? seated : standing;
    const root: IAutoMovieRigidTransform = rootAt(rotation, level);
    const links: Partial<Record<Link, IAutoMovieQuaternion>> = {};
    for (const link of Object.keys(key.turns ?? {}) as Link[]) {
      const turn: readonly [number, number, number] = key.turns![link]!;
      if (bones[link]?.joint.type !== "spherical" || seatLinks.includes(link))
        return refuseLeggedPosture(
          `keys[${i}].turns.${link}`,
          turn,
          "Turn a spherical link outside the pelvis support's carrier chain.",
        );
      links[link] = toRotation({ x: turn[0], y: turn[1], z: turn[2], order: "XYZ" });
      authored[link] = true;
    }
    const pose: IAutoMovieMotionPose<Link> = { root, links, travels: {} };
    let frame: IAutoMovieEntity.IPosed<Link, string>;
    try {
      frame = admitted.pose(pose);
    } catch (error) {
      return refuseLeggedPosture(
        `keys[${i}].turns`,
        key.turns,
        "Keep the turns within the rig's limits.",
        String(error),
      );
    }
    const type: "pass" | "stop" = typeAt(i);
    rootKeys.push({ type, time: key.time, value: rotation });
    levelKeys.push({ type, time: key.time, value: level });
    samples.push({
      type,
      time: key.time,
      pose,
      frame,
      planted: key.planted,
      seated: key.posture === "sit",
    });
  }
  const rotationCurve = AutoMovieEngineMotionKeyCurve.prepareRotation(rootKeys);
  const levelCurve = AutoMovieEngineMotionKeyCurve.prepare(levelKeys);
  if (!rotationCurve.success || !levelCurve.success) {
    const fix = "Give posture keys on a valid film clock.";
    return refuseLeggedPosture("keys", keys, fix, fix, null, [
      ...(rotationCurve.success ? [] : rotationCurve.errors),
      ...(levelCurve.success ? [] : levelCurve.errors),
    ]);
  }
  const rotationAt: (t: number) => IAutoMovieQuaternion = rotationCurve.value.at;
  const levelAt: (t: number) => number = levelCurve.value.at;

  const readers: IPostureLimbReader<Link>[] = [];
  const moving: Link[] = [];
  for (const plant of plants) {
    if (!samples.some((key: IPostureFootKey<Effector, Link>): boolean =>
      key.planted?.includes(plant.id) ?? true,
    )) continue;
    const limb = prepareLeggedPostureLimb(plant, bones, admitted, samples);
    if ("success" in limb) return limb;
    if (limb.links.some((link: Link): boolean => moving.includes(link)))
      return refuseLeggedPosture("entity.effectors", plant.id, "Give planting feet disjoint limb chains.");
    moving.push(...limb.links);
    const reader = prepareLeggedPostureLimbCurves(limb);
    if ("success" in reader) return reader;
    readers.push(reader);
  }
  const supports: Link[] = [...seatLinks];
  for (const read of readers) {
    for (let link: Link | null = read.parent; link !== null; link = bones[link]!.parent) {
      if (moving.includes(link))
        return refuseLeggedPosture("entity.effectors", link, "Hang each planting foot from a body link outside the other chains.");
      if (!supports.includes(link)) supports.push(link);
    }
  }

  const linkReaders: IPostureLink<Link>[] = [];
  for (const link of Object.keys(authored) as Link[]) {
    if (moving.includes(link)) continue;
    const curve = AutoMovieEngineMotionKeyCurve.prepareRotation(samples.map(
      (key: IPostureFootKey<Effector, Link>): AutoMovieEngineMotionKeyCurve.IRotationKey => ({
        type: key.type,
        time: key.time,
        value: key.pose.links[link] ?? ORIGIN.rotation,
      }),
    ));
    if (!curve.success) {
      const fix = "Give turns that a rotation curve can read.";
      return refuseLeggedPosture("keys.turns", link, fix, fix, null, curve.errors);
    }
    linkReaders.push({ link, rotation: curve.value.at });
  }
  const start: number = keys[0]!.time;
  const end: number = keys[keys.length - 1]!.time;
  const shakes = prepareShakes(
    props.shakes ?? [],
    bones,
    [...moving, ...supports],
    start,
    end,
  );
  if (!Array.isArray(shakes)) return shakes;
  const shakeReaders: readonly Shake<Link>[] = shakes;
  const needed: Link[] = readers.map((read): Link => read.parent);
  const linksAt: (pose: IAutoMovieMotionPose<Link>) => Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>> =
    admitted.links?.(needed) ?? ((pose: IAutoMovieMotionPose<Link>) => admitted.pose(pose).links);

  function pose(t: number): IAutoMovieMotionPose<Link> {
    const root: IAutoMovieRigidTransform = rootAt(rotationAt(t), levelAt(t));
    const links: Partial<Record<Link, IAutoMovieQuaternion>> = {};
    for (const { link, rotation } of linkReaders) links[link] = rotation(t);
    for (const shake of shakeReaders) shake(t, links);
    const value: IAutoMovieMotionPose<Link> = { root, links, travels: {} };
    if (readers.length === 0) return value;
    const frames: Readonly<Partial<Record<Link, IAutoMovieRigidTransform>>> = linksAt(
      value,
    );
    for (const read of readers) read.place(t, frames[read.parent]!, links);
    return value;
  }
  return {
    success: true,
    value: {
      entity,
      start,
      end,
      pose,
      rate: (): null => null,
      cycles: [],
      instants: keys.map(
        (key: IAutoMovieMotionLegged.IPoseKey<Effector, Link>, i: number): IAutoMovieMotionEntityPlan.IInstant =>
          ({ name: `${key.posture}${i + 1}`, time: key.time }),
      ),
    },
  };
}
