import type {
  AutoMovieQuaternionTuple,
  AutoMovieVector3Tuple,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { humanSkeletonMathFromAxisAngle } from "../kinematics/skeleton-math/humanSkeletonMathFromAxisAngle";
import { humanSkeletonMathRotate } from "../kinematics/skeleton-math/humanSkeletonMathRotate";
import { HUMAN_JAW_METAHUMAN } from "./HUMAN_JAW_METAHUMAN";
import type { IHumanJawMetaHuman } from "./IHumanJawMetaHuman";
import type { IHumanJawRig } from "./IHumanJawRig";
import { humanJawAngles } from "./humanJawAngles";

/**
 * Derive a Human's jaw joint and the motion each ARKit jaw channel gives it
 * from MetaHuman's jaw.
 *
 * MetaHuman's head reaches this one by the similarity in the midsagittal
 * plane that carries its eyes' midpoint and lower incisors' edge onto this
 * head's, landmarks both heads have; it carries `FACIAL_C_Jaw`, turns each
 * channel's axis and scales each slide.
 *
 * MetaHuman turns `FACIAL_C_Jaw` under `jawOpen` and slides it. The joint is
 * the fixed point of that motion in the midsagittal plane, `f + (I - R)^-1 s`
 * for the joint `f`, the turn `R` and the slide `s`, so one turn about it
 * carries the jaw as the rig's turn and slide do: the centre of rotation of
 * an opening, which Mehl et al. 2025 find below the condyle. A channel turns
 * the joint as MetaHuman turns `FACIAL_C_Jaw`, split into the jaw's clinical
 * angles in the engine's order (twist, then abduction, then flexion, nearest
 * the bone), and leaves as `residual` the slide that turn about the joint
 * misses of MetaHuman's motion; `jawOpen` leaves none.
 *
 * The flexion limit opens the incisors' edge 52.9 mm along its chord about
 * the pivot, the maximal active opening `IAutoMovieHumanJawPose.opening`
 * admits.
 *
 * The logic is MPFB2's: one `jaw` bone hinged under `head` carries the
 * mandible, and `faceunits01`'s `jawOpen` turns HM08's lower teeth about one
 * centre below the condyle, where Mehl et al. 2025 place the centre of
 * rotation of an opening. MetaHuman supplies only the values, the place of
 * the centre and each channel's turn and slide (`HUMAN_JAW_METAHUMAN`).
 *
 * References: MakeHuman community, MPFB2 d9648f3,
 * `src/mpfb/data/rigs/standard/rig.default.json` (CC0), the `jaw` bone;
 * MakeHuman `faceunits01` targets (CC0), `jawOpen`; A. C. Mehl et al.,
 * Clin. Oral Investig. 29:530, 2025, doi:10.1007/s00784-025-06619-4
 * (docs/sources/mehl-2025-jaw-centre-of-rotation.md);
 * docs/sources/metahuman-face-rig.md.
 *
 * @param eye The right eye's globe centre, millimetres.
 * @param mouth The mouth, millimetres.
 * @param law MetaHuman's jaw.
 * @returns The jaw's joint and channels, metres and degrees.
 */
export function deriveHumanJawRig(
  eye: readonly number[],
  mouth: Pick<IAutoMovieHumanOralAnatomy, "teeth">,
  law: IHumanJawMetaHuman = HUMAN_JAW_METAHUMAN,
): IHumanJawRig {
  const centrals: IAutoMovieHumanToothPlacement[] = mouth.teeth
    .filter((t: IAutoMovieHumanToothPlacement): boolean => t.jaw === "lower")
    .sort(
      (a: IAutoMovieHumanToothPlacement, b: IAutoMovieHumanToothPlacement): number =>
        Math.abs(a.neck[2]) - Math.abs(b.neck[2]),
    )
    .slice(0, 2);
  if (centrals.length !== 2)
    throw new Error("A jaw needs the lower central incisors.");
  function edge(t: IAutoMovieHumanToothPlacement, k: number): number {
    return t.neck[k]! + t.axis[k]! * t.crown.height;
  }
  const incisor: AutoMovieVector3Tuple = [
    (edge(centrals[0]!, 0) + edge(centrals[1]!, 0)) / 2,
    (edge(centrals[0]!, 1) + edge(centrals[1]!, 1)) / 2,
    0,
  ];

  // The similarity k = u / U of complex numbers, where U and u run from the
  // eyes' midpoint to the incisors' edge in MetaHuman's head and this one.
  const ux: number = incisor[0] - eye[0]!;
  const uy: number = incisor[1] - eye[1]!;
  const [Ux, Uy] = law.incisor;
  const norm: number = Ux * Ux + Uy * Uy;
  const ka: number = (ux * Ux + uy * Uy) / norm;
  const kb: number = (uy * Ux - ux * Uy) / norm;
  const scale: number = Math.hypot(ka, kb);
  function carry(v: readonly number[]): AutoMovieVector3Tuple {
    return [
      ka * v[0]! - kb * v[1]!,
      kb * v[0]! + ka * v[1]!,
      scale * (v[2] ?? 0),
    ];
  }
  function turn(axis: readonly number[]): AutoMovieVector3Tuple {
    const n: number = Math.hypot(axis[0]!, axis[1]!, axis[2]!);
    const scaled: number = scale * n;
    return [
      (ka * axis[0]! - kb * axis[1]!) / scaled,
      (kb * axis[0]! + ka * axis[1]!) / scaled,
      axis[2]! / n,
    ];
  }
  const facial: AutoMovieVector3Tuple = carry(law.joint);
  facial[0] += eye[0]!;
  facial[1] += eye[1]!;

  // The fixed point of jawOpen's turn about -Z and slide: (I - R) d = s in
  // the plane, where R turns (x, y) to (x cos + y sin, -x sin + y cos).
  type Row = IHumanJawMetaHuman["channels"][number];
  const open: Row | undefined = law.channels.find(
    (row: Row): boolean => row.channel === "jawOpen",
  );
  if (open === undefined || open.axis[0] !== 0 || open.axis[1] !== 0)
    throw new Error("MetaHuman's jawOpen must turn about the frame's Z.");
  const theta: number = (-open.axis[2] * open.degrees) / DEGREES;
  const s: AutoMovieVector3Tuple = carry(open.slide);
  const gap: number = 1 - Math.cos(theta);
  const sn: number = Math.sin(theta);
  const det: number = 2 * gap;
  const pivot: AutoMovieVector3Tuple = [
    facial[0] + (gap * s[0] + sn * s[1]) / det,
    facial[1] + (-sn * s[0] + gap * s[1]) / det,
    0,
  ];
  const lever: AutoMovieVector3Tuple = [
    incisor[0] - pivot[0],
    incisor[1] - pivot[1],
    incisor[2] - pivot[2],
  ];
  const reach: number = Math.hypot(lever[0], lever[1]);
  if (reach <= OPENING / 2)
    throw new Error("A jaw's incisors stand too near its joint to open.");

  const offset: AutoMovieVector3Tuple = [
    pivot[0] - facial[0],
    pivot[1] - facial[1],
    pivot[2] - facial[2],
  ];
  const channels: IHumanJawRig.IChannel[] = law.channels.map(
    (row: Row): IHumanJawRig.IChannel => {
      const rotation: AutoMovieQuaternionTuple =
        humanSkeletonMathFromAxisAngle(turn(row.axis), row.degrees);
      // r = (R - I)(pivot - facial) + slide: what turning about the joint
      // misses of turning about FACIAL_C_Jaw and sliding.
      const turned: AutoMovieVector3Tuple = humanSkeletonMathRotate(
        rotation,
        offset,
      );
      const slide: AutoMovieVector3Tuple = row === open ? s : carry(row.slide);
      const residual: AutoMovieVector3Tuple = [
        turned[0] - offset[0] + slide[0],
        turned[1] - offset[1] + slide[1],
        turned[2] - offset[2] + slide[2],
      ];
      const arm: AutoMovieVector3Tuple = humanSkeletonMathRotate(rotation, lever);
      const [flexion, abduction, twist]: ReturnType<typeof humanJawAngles> =
        humanJawAngles(rotation);
      return {
        channel: row.channel,
        flexion,
        abduction,
        twist,
        rotation,
        residual: [
          residual[0] / 1000,
          residual[1] / 1000,
          residual[2] / 1000,
        ],
        incisorShift: [
          (arm[0] + pivot[0] + residual[0] - incisor[0]) / 1000,
          (arm[1] + pivot[1] + residual[1] - incisor[1]) / 1000,
          (arm[2] + pivot[2] + residual[2] - incisor[2]) / 1000,
        ],
      };
    },
  );
  return {
    pivot: [pivot[0] / 1000, pivot[1] / 1000, 0],
    incisor: [incisor[0] / 1000, incisor[1] / 1000, 0],
    facialJaw: [facial[0] / 1000, facial[1] / 1000, facial[2] / 1000],
    headTurn: Math.atan2(kb, ka) * DEGREES,
    reach: reach / 1000,
    flexionLimit: 2 * Math.asin(OPENING / (2 * reach)) * DEGREES,
    channels,
  };
}

/** Maximal active interincisal opening, mm (`IAutoMovieHumanJawPose.opening`). */
const OPENING: number = 52.9;

const DEGREES: number = 180 / Math.PI;
