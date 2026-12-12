import type {
  IAutoMovieResolveHumanoidRingModules,
  IAutoMovieVector3,
} from "@automovie/interface";

import { ellipsePerimeterRamanujan1 } from "../ellipse-atlas/ellipsePerimeterRamanujan1";
import {
  add as addVector3,
  cross as crossVector3,
  dot,
  length as lengthVector3,
  prepareLerp,
  scale,
  subtract,
} from "../vectors/vector3";
import { UP } from "../vectors/vector3/UP";
import { CHEST_SHARE } from "./CHEST_SHARE";
import { HAND_DIGIT } from "./HAND_DIGIT";
import type { IFootAxes } from "./IFootAxes";
import type { ISection } from "./ISection";
import { NECK_PITCH_TANGENT } from "./NECK_PITCH_TANGENT";
import { RING_LEFT } from "./RING_LEFT";
import { SIDES } from "./SIDES";
import { TIP_BEVEL } from "./TIP_BEVEL";
import { WAIST_SHARE } from "./WAIST_SHARE";
import { hingeBevel } from "./hingeBevel";
import { section } from "./section";
import { vector } from "./vector";

export function resolveHumanoidRingModules(
  bones: readonly IAutoMovieResolveHumanoidRingModules.IBone[],
): IAutoMovieResolveHumanoidRingModules.IModule[] {
  function find(
    name: string,
  ): IAutoMovieResolveHumanoidRingModules.IBone | undefined {
    return [...bones]
      .reverse()
      .find(
        (bone: IAutoMovieResolveHumanoidRingModules.IBone): boolean =>
          bone.bone === name,
      );
  }
  function childrenOf(
    parent: IAutoMovieResolveHumanoidRingModules.IBone,
  ): IAutoMovieResolveHumanoidRingModules.IBone[] {
    return bones.filter(
      (bone: IAutoMovieResolveHumanoidRingModules.IBone): boolean =>
        bone.parent === parent.bone,
    );
  }
  function boneAt(name: string): IAutoMovieResolveHumanoidRingModules.IBone {
    const bone: IAutoMovieResolveHumanoidRingModules.IBone | undefined =
      find(name);
    if (bone === undefined)
      throw new Error(`Missing ring module skeleton bone: ${name}`);
    return bone;
  }
  function at(
    bone: IAutoMovieResolveHumanoidRingModules.IBone,
  ): IAutoMovieVector3 {
    return vector(bone.position);
  }
  function average(
    list: readonly IAutoMovieResolveHumanoidRingModules.IBone[],
  ): IAutoMovieVector3 {
    if (list.length === 0)
      throw new Error("A ring module requires joint endpoints");
    let centre: IAutoMovieVector3 = { x: 0, y: 0, z: 0 };
    for (const bone of list) centre = addVector3(centre, at(bone));
    return scale(centre, 1 / list.length);
  }
  const modules: IAutoMovieResolveHumanoidRingModules.IModule[] = [];
  function add(
    bone: IAutoMovieResolveHumanoidRingModules.IBone,
    sections: ISection[],
    axis: IAutoMovieVector3,
    breadth: IAutoMovieVector3 | null,
    pole: IAutoMovieVector3 | null,
  ): void {
    // A section frame: the plane's normal, the first in-plane axis across the
    // breadth axis (forward when none is given), the second along it. Every
    // section lies square to the module's axis unless it names its own normal.
    function frame(
      plane: IAutoMovieVector3,
    ): [IAutoMovieVector3, IAutoMovieVector3] {
      const normal: IAutoMovieVector3 = scale(plane, 1 / lengthVector3(plane));
      let u: IAutoMovieVector3 =
        breadth === null ? { x: 1, y: 0, z: 0 } : crossVector3(breadth, normal);
      u = subtract(
        u,
        scale(
          normal,
          dot(u, normal),
        ),
      );
      if (dot(u, u) < Number.EPSILON)
        u = subtract(
          { x: 0, y: 1, z: 0 },
          scale(normal, normal.y),
        );
      u = scale(
        u,
        1 / lengthVector3(u),
      );
      const cross: IAutoMovieVector3 = crossVector3(normal, u);
      return [u, scale(cross, 1 / lengthVector3(cross))];
    }
    const square: [IAutoMovieVector3, IAutoMovieVector3] = frame(axis);
    modules.push({
      bone: bone.bone,
      axis,
      breadth,
      pole,
      rings: sections.map(
        ({
          normal,
          ...ring
        }: ISection): IAutoMovieResolveHumanoidRingModules.IRing => {
          const [u, v]: [IAutoMovieVector3, IAutoMovieVector3] =
            normal === undefined ? square : frame(normal);
          return {
            ...ring,
            points: Array.from(
              { length: SIDES },
              (_: unknown, index: number): IAutoMovieVector3 => {
                const angle: number = (2 * Math.PI * index) / SIDES;
                return addVector3(
                  ring.centre,
                  addVector3(
                    scale(
                      u,
                      Math.cos(angle) * ring.depth,
                    ),
                    scale(
                      v,
                      Math.sin(angle) * ring.breadth,
                    ),
                  ),
                );
              },
            ),
          };
        },
      ),
    });
  }

  // Shared horizontal boundaries keep the rest torso's adjoining modules
  // aligned.
  const hips: IAutoMovieResolveHumanoidRingModules.IBone = boneAt("hips");
  const spine: IAutoMovieResolveHumanoidRingModules.IBone = boneAt("spine");
  const chest: IAutoMovieResolveHumanoidRingModules.IBone = boneAt("chest");
  const neck: IAutoMovieResolveHumanoidRingModules.IBone = boneAt("neck");
  const head: IAutoMovieResolveHumanoidRingModules.IBone = boneAt("head");
  const leftThigh: IAutoMovieResolveHumanoidRingModules.IBone =
    boneAt("leftUpperLeg");
  const rightThigh: IAutoMovieResolveHumanoidRingModules.IBone =
    boneAt("rightUpperLeg");
  function span(left: string, right: string, floor: number): number {
    return Math.max(
      floor,
      Math.abs(boneAt(left).position[2] - boneAt(right).position[2]) / 2 +
        Math.max(boneAt(left).radius, boneAt(right).radius),
    );
  }
  const hipBreadth: number = span("leftUpperLeg", "rightUpperLeg", hips.radius);
  const shoulderBreadth: number = span(
    "leftUpperArm",
    "rightUpperArm",
    chest.radius,
  );
  const shoulderCentre: IAutoMovieVector3 = average([
    boneAt("leftUpperArm"),
    boneAt("rightUpperArm"),
  ]);
  const hipRing: ISection = section(at(hips), hips.radius, hipBreadth);
  // A trunk is wider than deep: the waist and chest keep their girth radius
  // as depth and widen to the anthropometric share of the shoulder breadth,
  // so the torso does not pinch between the hips and the shoulders.
  const lumbarRing: ISection = section(
    at(spine),
    spine.radius,
    Math.max(spine.radius, WAIST_SHARE * shoulderBreadth),
  );
  const chestRing: ISection = section(
    at(chest),
    chest.radius,
    Math.max(chest.radius, CHEST_SHARE * shoulderBreadth),
  );
  const pelvisBottom: IAutoMovieVector3 = at(hips);
  const thighRadius: number = Math.min(leftThigh.radius, rightThigh.radius);
  pelvisBottom.y -= thighRadius;
  // Narrow to the medial thigh borders at the crotch. Where the two tubes
  // touch, keep the central section inside their shared proximal width.
  const crotch: number =
    Math.abs(leftThigh.position[2] - rightThigh.position[2]) / 2 -
    thighRadius;
  add(
    hips,
    [
      {
        centre: pelvisBottom,
        depth: Math.min(hipRing.depth, thighRadius),
        breadth: crotch > 0 ? crotch : thighRadius / 2,
      },
      hipRing,
      lumbarRing,
    ],
    UP,
    null,
    null,
  );
  add(spine, [lumbarRing, chestRing], UP, null, null);

  // The neck and head stay on their own rigid pivots. The lower head ring
  // reaches the existing chin landmark and overlaps the neck behind the pivot;
  // it alone is pitched along that jaw line. The cranial rings stay square to
  // the upright head, so the brow, the eyes' front and the ears keep their
  // places and the face regions their anatomy.
  const crown: IAutoMovieVector3 =
    head.tip !== null
      ? vector(head.tip)
      : addVector3(at(head), {
          x: 0,
          y: 2 * head.radius,
          z: 0,
        });
  const neckTop: number = neck.radius * 0.92;
  const lowerNeck: IAutoMovieVector3 = at(neck);
  const headCentre: IAutoMovieVector3 = at(head);
  // Vertebral centres lie behind the throat. Align the anterior surfaces
  // at the atlas's anterior tangent and share the lower section with chest.
  const throat: number = headCentre.x + neckTop;
  const neckRings: ISection[] = [
    section({ ...lowerNeck, x: throat - neck.radius }, neck.radius, neck.radius),
    section({ ...headCentre, x: throat - neckTop }, neckTop, neckTop),
  ];
  const jawTip: readonly [number, number, number] | null | undefined =
    find("jaw")?.tip;
  const behind: number = neckRings[1]!.centre.x - neckTop;
  let jawRing: ISection = neckRings[1]!;
  if (
    jawTip !== null &&
    jawTip !== undefined &&
    jawTip[0] > headCentre.x &&
    jawTip[1] < headCentre.y
  ) {
    const backY: number = headCentre.y - neckTop * NECK_PITCH_TANGENT;
    const slope: number = (jawTip[1] - backY) / (jawTip[0] - behind);
    const frameScale: number = Math.hypot(1, slope);
    jawRing = {
      centre: {
        x: (behind + jawTip[0]) / 2,
        y: (backY + jawTip[1]) / 2,
        z: headCentre.z,
      },
      depth: ((jawTip[0] - behind) / 2) * frameScale,
      breadth: neckTop,
      normal: { x: -slope, y: 1, z: 0 },
    };
  }
  const crownAt: (ratio: number) => IAutoMovieVector3 =
    prepareLerp(headCentre, crown);
  // FaceBase 3D Facial Norms, age 23, European Caucasian combined group:
  // 148.12 mm maximum width over 191.36 mm maximum length, rounded to 0.77
  // (Weinberg et al., doi:10.1597/15-199, CDC tables 39061/DS2 pp. 3, 19).
  // The stylized vault takes that ratio at the brow. Both measurements are
  // skull maxima; the selection of the brow as their section is authored.
  // Preserve the brow's circumference and front edge.
  const cranialBreadthRatio: number = 0.77;
  const depth: number =
    (2 * Math.PI * head.radius) /
    ellipsePerimeterRamanujan1(1, cranialBreadthRatio);
  const brow: IAutoMovieVector3 = crownAt(0.35);
  const previousBrow: ISection = section(brow, head.radius, 0.92 * head.radius);
  brow.x += previousBrow.depth - depth;
  const band: number = (0.75 - 0.35) / (1 - 0.35);
  const topBand: IAutoMovieVector3 = prepareLerp(brow, crown)(band);
  const topScale: number = Math.sqrt(1 - band * band);
  add(
    head,
    [
      jawRing,
      { centre: brow, depth, breadth: depth * cranialBreadthRatio },
      {
        centre: topBand,
        depth: depth * topScale,
        breadth: depth * topScale * cranialBreadthRatio,
      },
    ],
    UP,
    null,
    crown,
  );
  const neckBase: ISection = neckRings[0]!;
  const shoulderRing: ISection = section(shoulderCentre, chest.radius, shoulderBreadth);
  // The midpoint of a quarter-ellipse keeps the shoulder cap on the broad
  // side of the neck-to-shoulder chord.
  const trapezius: ISection = {
    centre: prepareLerp(shoulderCentre, neckBase.centre)(0.5),
    depth: (shoulderRing.depth + neckBase.depth) / 2,
    breadth: neckBase.breadth + (shoulderBreadth - neckBase.breadth) * Math.sqrt(0.75),
  };
  add(chest, [chestRing, shoulderRing, trapezius, neckBase], UP, null, null);
  add(neck, neckRings, UP, null, null);

  const footAxes: IFootAxes = { left: undefined, right: undefined };
  for (const side of ["left", "right"] as const) {
    const hand: IAutoMovieResolveHumanoidRingModules.IBone = boneAt(
      `${side}Hand`,
    );
    const roots: IAutoMovieResolveHumanoidRingModules.IBone[] = [
      "Index",
      "Middle",
      "Ring",
      "Little",
    ].map(
      (digit: string): IAutoMovieResolveHumanoidRingModules.IBone =>
        boneAt(`${side}${digit}Proximal`),
    );
    // The palm's axis aims at the mean of the finger roots and its end
    // section sits at the farthest root along that axis, so every finger
    // starts on or inside the palm and no knuckle is left bare beyond it.
    const wristCentre: IAutoMovieVector3 = at(hand);
    const mean: IAutoMovieVector3 = average(roots);
    const toward: IAutoMovieVector3 = subtract(mean, wristCentre);
    const reach: number = lengthVector3(toward);
    if (reach <= 0)
      throw new Error(
        `The palm of ${hand.bone} has no length to its fingers`,
      );
    const palmDirection: IAutoMovieVector3 = scale(toward, 1 / reach);
    const farthest: number = Math.max(
      ...roots.map(
        (root: IAutoMovieResolveHumanoidRingModules.IBone): number =>
          dot(subtract(at(root), wristCentre), palmDirection),
      ),
    );
    const knuckles: IAutoMovieVector3 = addVector3(
      wristCentre,
      scale(palmDirection, farthest),
    );
    const across: IAutoMovieVector3 = subtract(at(roots[0]!), at(roots[3]!));
    const width: number =
      lengthVector3(across) / 2 +
      Math.max(roots[0]!.radius, roots[3]!.radius);
    const wrist: number = Math.min(
      hand.radius,
      boneAt(`${side}LowerArm`).radius,
    );
    add(
      hand,
      [
        hingeBevel(wristCentre, palmDirection, wrist, -1),
        section(wristCentre, wrist, wrist),
        section(knuckles, hand.radius, Math.max(width, hand.radius)),
      ],
      palmDirection,
      across,
      null,
    );

    const subtalar: IAutoMovieResolveHumanoidRingModules.IBone = boneAt(
      `${side}Subtalar`,
    );
    const midfoot: IAutoMovieResolveHumanoidRingModules.IBone = boneAt(
      `${side}Midfoot`,
    );
    const toes: IAutoMovieResolveHumanoidRingModules.IBone[] =
      childrenOf(midfoot);
    const toeCentre: IAutoMovieVector3 = average(toes);
    const foot: IAutoMovieResolveHumanoidRingModules.IBone | undefined = find(
      `${side}Foot`,
    );
    const tip: readonly [number, number, number] | null | undefined = find(
      `${side}HalluxDistal`,
    )?.tip;
    const heel: IAutoMovieVector3 = at(subtalar);
    let lateral: IAutoMovieVector3 = RING_LEFT;
    let footAxis: IAutoMovieVector3 | undefined;
    if (foot?.heel !== undefined && tip !== null && tip !== undefined) {
      const rear: IAutoMovieVector3 = vector(foot.heel);
      const axis: IAutoMovieVector3 = {
        x: tip[0] - rear.x,
        y: 0,
        z: tip[2] - rear.z,
      };
      const length: number = lengthVector3(axis);
      if (length === 0)
        throw new Error(`Invalid polygon foot outline: ${foot.bone}`);
      footAxis = scale(axis, 1 / length);
      footAxes[side] = footAxis;
      lateral = crossVector3(footAxis, UP);
      const retreat: number = dot(subtract(rear, heel), footAxis);
      heel.x += footAxis.x * retreat;
      heel.z += footAxis.z * retreat;
    }
    // The toe roots and their girths span the metatarsal heads across the
    // foot. A fanned row is not symmetric about its mean root or about the
    // midfoot joint, so the forefoot sections centre on the span itself and
    // reach its two borders, no farther.
    let inner: number = Infinity;
    let outer: number = -Infinity;
    let toeReach: number = subtalar.radius;
    for (const toe of toes) {
      const across: number = dot(subtract(at(toe), toeCentre), lateral);
      inner = Math.min(inner, across - toe.radius);
      outer = Math.max(outer, across + toe.radius);
      toeReach = Math.max(toeReach, Math.abs(across) + toe.radius);
    }
    const footWidth: number = Math.max(subtalar.radius, (outer - inner) / 2);
    const middle: number = (outer + inner) / 2;
    // The forefoot's plantar depth stays the girth's over the farther toe
    // root's reach, so the sole keeps the plane the stance and contact laws
    // stand it on; only its borders across the foot move.
    const depth: number = (midfoot.radius * midfoot.radius) / toeReach;
    function centred(point: IAutoMovieVector3): IAutoMovieVector3 {
      return addVector3(
        point,
        scale(
          lateral,
          dot(
            subtract(toeCentre, point),
            lateral,
          ) + middle,
        ),
      );
    }
    const tread: IAutoMovieVector3 = centred(at(midfoot));
    const forefoot: IAutoMovieVector3 = centred(toeCentre);
    add(
      subtalar,
      [
        section(heel, subtalar.radius, subtalar.radius),
        { centre: tread, depth, breadth: footWidth },
      ],
      footAxis ?? subtract(at(midfoot), at(subtalar)),
      lateral,
      null,
    );
    add(
      midfoot,
      [
        { centre: tread, depth, breadth: footWidth },
        { centre: forefoot, depth, breadth: footWidth },
      ],
      footAxis ?? subtract(toeCentre, at(midfoot)),
      lateral,
      null,
    );
  }

  // Each remaining segment once. Scapula and foot joints are coincident
  // driving pivots whose descendants carry the form.
  for (const bone of bones) {
    if (
      modules.some(
        (module: IAutoMovieResolveHumanoidRingModules.IModule): boolean =>
          module.bone === bone.bone,
      ) ||
      /(?:Shoulder|Scapula|Foot|Eye)$/.test(bone.bone) ||
      bone.bone === "jaw" ||
      bone.bone === "atlas"
    )
      continue;
    const next: IAutoMovieResolveHumanoidRingModules.IBone | undefined =
      childrenOf(bone).find(
        (child: IAutoMovieResolveHumanoidRingModules.IBone): boolean =>
          child.bone !== "jaw" && !child.bone.endsWith("Eye"),
      );
    const end: readonly [number, number, number] | undefined =
      bone.tip ?? next?.position;
    if (end === undefined) continue;
    const start: IAutoMovieVector3 = at(bone);
    const finish: IAutoMovieVector3 = vector(end);
    const axis: IAutoMovieVector3 = subtract(finish, start);
    if (dot(axis, axis) <= 0) continue;
    const distal: number =
      bone.tip === null
        ? Math.min(bone.radius, next?.radius ?? bone.radius)
        : bone.radius * TIP_BEVEL;
    const toe: RegExpExecArray | null =
      /^(left|right)(?:Hallux|Toe[2-5])/.exec(bone.bone);
    const outlineAxis: IAutoMovieVector3 | undefined =
      toe === null ? undefined : footAxes[toe[1] as "left" | "right"];
    // A hand phalanx collides as the capsule of its girth radius from its
    // joint, whose cap ends at its tip (the profile's capsule phalanges); its
    // other rings lie within that capsule, and a leaf's bevelled end ring is
    // set back from the tip until it does too: the cap's centre lies
    // c = min(r, span) behind the tip, so a ring of radius rho at depth s
    // behind the tip lies on the cap when (c - s)^2 + rho^2 = r^2.
    const length: number = Math.sqrt(dot(axis, axis));
    const setBack: number =
      bone.tip !== null && HAND_DIGIT.test(bone.bone)
        ? Math.max(
            0,
            Math.min(bone.radius, length) -
              Math.sqrt(bone.radius * bone.radius - distal * distal),
          )
        : 0;
    const lineAt: (ratio: number) => IAutoMovieVector3 =
      prepareLerp(start, finish);
    const last: IAutoMovieVector3 =
      setBack === 0 ? finish : lineAt(1 - setBack / length);
    const limb: string = bone.bone.replace(/^(?:left|right)/u, "");
    const lowerArm: boolean = limb === "LowerArm";
    const lowerLeg: boolean = limb === "LowerLeg";
    const upperArm: boolean = limb === "UpperArm";
    const upperLeg: boolean = limb === "UpperLeg";
    const startIsHinge: boolean = lowerArm || lowerLeg;
    const endIsHinge: boolean = upperArm || upperLeg || lowerArm;
    const proximal: number = startIsHinge
      ? Math.min(bone.radius, boneAt(bone.parent!).radius)
      : bone.radius;
    // Forearm belly at 0.215 of its elbow-to-stylion length (four scanned
    // reference bodies). Calf at the mean of ANSUR 1988 men's and women's
    // axial sites measured down from the knee: 0.346 and 0.359.
    const middleShare: number = lowerArm ? 0.215 : lowerLeg ? 0.3525 : 0.5;
    const middleRadius: number =
      upperArm || upperLeg ? (bone.radius + distal) / 2 : bone.radius;
    const sections: ISection[] = [
      section(start, proximal, proximal),
      section(lineAt(middleShare), middleRadius, middleRadius),
      section(last, distal, distal),
    ];
    if (startIsHinge || endIsHinge) {
      const unitAxis: IAutoMovieVector3 = scale(axis, 1 / length);
      if (startIsHinge)
        sections.unshift(hingeBevel(start, unitAxis, proximal, -1));
      if (endIsHinge) sections.push(hingeBevel(last, unitAxis, distal, 1));
    }
    add(
      bone,
      sections,
      outlineAxis ?? axis,
      outlineAxis === undefined ? null : crossVector3(outlineAxis, UP),
      null,
    );
  }
  return modules;
}
