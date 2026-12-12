import { AutoMovieEngineLoftChain } from "@automovie/engine";
import { humanSkeletonChainGirth } from "../../kinematics/skeleton-chain/humanSkeletonChainGirth";
import type {
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieHumanBodyCalibration,
  IAutoMovieHumanCalibrationBone,
  IAutoMovieHumanEyeSeat,
  IAutoMovieHumanJointCentres,
  IAutoMovieLoftChain,
} from "@automovie/interface";

/**
 * Every joint of the stickman skeleton.
 *
 * @param calibration Body calibration carrying its bind skeleton and skin.
 * @returns Joints in parent-before-child order, root first.
 */
export function humanJointCentresDerive(
  calibration: IAutoMovieHumanBodyCalibration,
): IAutoMovieResult<IAutoMovieHumanJointCentres.IJoint[], IAutoMovieGeometryError, null> {
  const skeleton: IAutoMovieHumanCalibrationBone[] | undefined =
    calibration.skeleton;
  if (skeleton === undefined)
    throw new Error("The calibration carries no skeleton");
  const S: number = calibration.stature;
  /**
   * Finger bone names and their chains.
   */
  const FINGERS: readonly (readonly [string, string])[] = [
    ["Index", "index"],
    ["Middle", "middle"],
    ["Ring", "ring"],
    ["Little", "little"],
  ];
  // A part's chain, or its host's where the realization left the part out
  // (a digit onto its hand or foot): the host's girth nearest the bone
  // stands for it, so the rig still binds and the missing part is the
  // realization's diagnostic, not the rig's failure.
  const HOSTS: Readonly<Record<string, string>> = {
    finger: "arm",
    thumb: "arm",
    toe: "foot",
  };
  function chain(name: string): IAutoMovieLoftChain {
    function find(n: string): IAutoMovieLoftChain | undefined {
      return calibration.chains.find(
        (c: IAutoMovieLoftChain): boolean => c.name === n,
      );
    }
    const found: IAutoMovieLoftChain | undefined = find(name);
    if (found !== undefined) return found;
    const [kind, side]: string[] = name.split(".");
    const host: IAutoMovieLoftChain | undefined =
      HOSTS[kind!] !== undefined ? find(`${HOSTS[kind!]}.${side}`) : undefined;
    if (host === undefined)
      throw new Error(`Stickman skeleton needs the ${name} chain`);
    return host;
  }
  const byBone: Map<string, IAutoMovieHumanCalibrationBone> = new Map<string, IAutoMovieHumanCalibrationBone>(
    skeleton.map(
      (
        b: IAutoMovieHumanCalibrationBone,
      ): [string, IAutoMovieHumanCalibrationBone] => [b.bone, b],
    ),
  );
  // A bone's segment middle: its joint and its leaf tip, or the joint and
  // the point it points to.
  function middleOf(bone: string): [number, number, number] {
    const b: IAutoMovieHumanCalibrationBone = byBone.get(bone)!;
    const end: [number, number, number] = b.tip ?? b.toward;
    return [
      (b.position[0] + end[0]) / 2,
      (b.position[1] + end[1]) / 2,
      (b.position[2] + end[2]) / 2,
    ];
  }
  // A chain's girth at the section whose axis point stands nearest a bone's
  // segment middle: the view parts' stations run along their own axes, so
  // a bone is found by place, not by height.
  function nearest(
    c: IAutoMovieLoftChain,
    p: readonly [number, number, number],
  ): ReturnType<typeof humanSkeletonChainGirth> {
    let best: number = c.layers[0]!.y;
    let least: number = Infinity;
    const findings: IAutoMovieGeometryError[] = [];
    for (const layer of c.layers) {
      const placed: ReturnType<typeof AutoMovieEngineLoftChain.placement> =
        AutoMovieEngineLoftChain.placement(c, layer.y);
      if (placed.warnings !== undefined) findings.push(...placed.warnings);
      if (!placed.success) return { ...placed, warnings: findings };
      const a: [number, number, number] = placed.value.axis;
      const distance: number = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]);
      if (distance < least) {
        least = distance;
        best = layer.y;
      }
    }
    const girth: ReturnType<typeof humanSkeletonChainGirth> = humanSkeletonChainGirth(c, best);
    return { ...girth, warnings: [...findings, ...(girth.warnings ?? [])] };
  }
  function around(c: IAutoMovieLoftChain, bone: string): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    return nearest(c, middleOf(bone));
  }
  const trunk: IAutoMovieLoftChain = chain("trunk");

  // The head mass when the realization kept it; without it the neck takes
  // the trunk's top ring (the neck seat) and the head the sphere through
  // its own segment, half the segment's length.
  const head: IAutoMovieLoftChain | undefined = calibration.chains.find(
    (c: IAutoMovieLoftChain): boolean => c.name === "head.mass",
  );
  function segment(bone: string): number {
    const b: IAutoMovieHumanCalibrationBone = byBone.get(bone)!;
    const end: [number, number, number] = b.tip ?? b.toward;
    return (
      Math.hypot(
        end[0] - b.position[0],
        end[1] - b.position[1],
        end[2] - b.position[2],
      ) / 2
    );
  }
  const headReading: IAutoMovieResult<number, IAutoMovieGeometryError, null> = head !== undefined
    ? around(head, "head")
    : { success: true, value: segment("head") };
  if (!headReading.success) return headReading;
  const headRadius: number = headReading.value;

  // A limb the realization has not lofted yet takes its girth from stature:
  // typical adult circumference over
  // stature (thigh 0.30, calf 0.21, foot 0.14, hallux 0.04, lesser toe 0.03,
  // finger 0.03; ANSUR II order of magnitude) as a radius, so the rig and its
  // blockout keep body proportions until the part is lofted.
  const STATURE_GIRTH: Readonly<Record<string, number>> = {
    UpperLeg: 0.3,
    LowerLeg: 0.21,
    Foot: 0.14,
    Subtalar: 0.14,
    Midfoot: 0.14,
    Hallux: 0.04,
    Toe: 0.03,
    Finger: 0.03,
  };
  function limb(name: string, bone: string): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    // Only the part's own chain measures it: a digit's host (the arm's
    // mitten or the foot) is the whole hand or forefoot there, so its
    // nearest ring gave a palm-wide proximal phalanx and a needle-thin
    // distal one instead of a digit's girth.
    const lofted: boolean = calibration.chains.some(
      (c: IAutoMovieLoftChain): boolean => c.name === name,
    );
    if (lofted) return around(chain(name), bone);
    const part: string = bone.replace(/^(left|right)/u, "");
    const key: string =
      Object.keys(STATURE_GIRTH).find((prefix: string): boolean =>
        part.startsWith(prefix),
      ) ?? "Finger";
    return { success: true, value: (STATURE_GIRTH[key]! * S) / (2 * Math.PI) };
  }

  function radius(bone: string): IAutoMovieResult<number, IAutoMovieGeometryError, null> {
    if (bone === "hips") return humanSkeletonChainGirth(trunk, 0.518 * S);
    if (bone === "spine") return humanSkeletonChainGirth(trunk, byBone.get("spine")!.position[1]);
    // The chest segment's girth at its middle, as every segment's: the
    // trunk's top ring is the neck seat, a neck girth, not the thorax.
    if (bone === "chest") return humanSkeletonChainGirth(trunk, middleOf("chest")[1]);
    if (bone === "neck" || bone === "atlas")
      return head !== undefined
        ? around(head, bone)
        : humanSkeletonChainGirth(trunk, trunk.layers[trunk.layers.length - 1]!.y);
    if (bone === "head") return { success: true, value: headRadius };
    if (bone === "jaw") return { success: true, value: headRadius * 0.12 };
    if (bone.endsWith("Eye"))
      return { success: true, value: calibration.eyes.find(
        (e: IAutoMovieHumanEyeSeat): boolean => `${e.side}Eye` === bone,
      )!.radius };
    const side: "left" | "right" = bone.startsWith("left") ? "left" : "right";
    const part: string = bone.slice(side.length);
    // The girdle's bones and the humerus take the arm's girth at the
    // shoulder centre, the arm's top ring, as the shoulder's skin around
    // them (the deltoid's breadth), so their reach covers the axilla.
    if (part === "Shoulder" || part === "Scapula" || part === "UpperArm") {
      const arm: IAutoMovieLoftChain = chain(`arm.${side}`);
      return nearest(arm, byBone.get(`${side}UpperArm`)!.position);
    }
    if (part === "LowerArm" || part === "Hand")
      return around(chain(`arm.${side}`), bone);
    if (part.startsWith("Thumb")) return limb(`thumb.${side}`, bone);
    for (const [name, key] of FINGERS)
      if (part.startsWith(name)) return limb(`finger.${side}.${key}`, bone);
    if (part === "UpperLeg" || part === "LowerLeg")
      return limb(`leg.${side}`, bone);
    if (part === "Foot" || part === "Subtalar" || part === "Midfoot") {
      const foot: ReturnType<typeof limb> = limb("foot." + side, bone);
      return foot.success ? { ...foot, value: foot.value * 0.6 * (part === "Midfoot" ? 0.8 : 1) } : foot;
    }
    if (part.startsWith("Hallux")) return limb(`toe.${side}.1`, bone);
    const toe: RegExpExecArray | null = /^Toe(\d)/.exec(part);
    if (toe !== null) return limb(`toe.${side}.${toe[1]}`, bone);
    throw new Error(`Stickman skeleton has no girth rule for ${bone}`);
  }
  const joints: IAutoMovieHumanJointCentres.IJoint[] = [];
  const warnings: IAutoMovieGeometryError[] = [...(headReading.warnings ?? [])];
  for (const bone of skeleton) {
    const measured: ReturnType<typeof radius> = radius(bone.bone);
    if (measured.warnings !== undefined) warnings.push(...measured.warnings);
    if (!measured.success) return { ...measured, warnings };
    joints.push({ ...bone, radius: measured.value });
  }
  return { success: true, value: joints, warnings };
}
