import type {
  AutoMovieSkinJoint,
  AutoMovieVector3Tuple,
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanSkinWeightBinding,
} from "@automovie/interface";

import { HUMAN_MOUTH_LINING_OWNERS } from "./HUMAN_MOUTH_LINING_OWNERS";
import type { IHumanDerivedSkinRig } from "./IHumanDerivedSkinRig";
import { prepareHumanMouthLiningBinding } from "./prepareHumanMouthLiningBinding";
import { smoothstep5 } from "./smoothstep5";
import { swapSkinJointSide } from "./swapSkinJointSide";
import { truncateAndNormalizeWeights } from "./truncateAndNormalizeWeights";

/**
 * Prepare a shape-invariant, bilaterally symmetric skin weight evaluator for a
 * derived Human rig.
 *
 * Weight transition curves follow MPFB2 CC0 `weights.default.json` measured on
 * HM08 (`mpfb2@d9648f3`, `LICENSE.md` section C). Evaluating on canonical `+Z`
 * (anatomical right) and swapping `right* <-> left*` on `-Z` / `.mirror`
 * guarantees exact bilateral mirror symmetry.
 *
 * The head's subtree takes the skin above the neck's ramp whole, on `head`;
 * the skin's preparation divides the face between the head and the jaw by
 * MPFB2's weights carried through the face's binding (`splitHumanFaceUnitJaw`).
 * The mouth's lining takes its bone's past the fornices
 * (`prepareHumanMouthLiningBinding`; generalization.md, Mouth), which bounds the
 * harmonic fill of the rest (`fillHumanMouthLining`).
 */
export function prepareHumanSkinWeightEvaluator(
  rig: IHumanDerivedSkinRig,
  mouth: IAutoMovieHumanOralAnatomy,
): (
  owner: string,
  pointMetres: AutoMovieVector3Tuple,
) => IAutoMovieHumanSkinWeightBinding {
  const ctx: ICanonicalContext = buildContext(rig, mouth);
  return (
    owner: string,
    pointMetres: AutoMovieVector3Tuple,
  ): IAutoMovieHumanSkinWeightBinding => {
    const isMirrorOwner: boolean = owner.endsWith(".mirror");
    const baseOwner: string = isMirrorOwner ? owner.slice(0, -7) : owner;
    const midline: boolean = !isMirrorOwner && Math.abs(pointMetres[2]) <= 1e-6;
    const isLeft: boolean =
      isMirrorOwner || (!midline && pointMetres[2] < 0);

    const canonicalPoint: AutoMovieVector3Tuple = isLeft
      ? [pointMetres[0], pointMetres[1], -pointMetres[2]]
      : pointMetres;
    const rightMap: Map<AutoMovieSkinJoint, number> = evaluateCanonicalRight(
      ctx,
      baseOwner,
      canonicalPoint,
    );

    if (midline) {
      // Exact sagittal midline vertices split any sided weights 50/50 between right and left.
      const sym: Map<AutoMovieSkinJoint, number> = new Map();
      for (const [joint, w] of rightMap) {
        const twin: AutoMovieSkinJoint = swapSkinJointSide(joint);
        if (twin === joint) addWeight(sym, joint, w);
        else {
          addWeight(sym, joint, 0.5 * w);
          addWeight(sym, twin, 0.5 * w);
        }
      }
      return truncateAndNormalizeWeights(sym);
    }

    if (!isLeft) return truncateAndNormalizeWeights(rightMap);

    const leftMap: Map<AutoMovieSkinJoint, number> = new Map();
    for (const [joint, w] of rightMap)
      addWeight(leftMap, swapSkinJointSide(joint), w);
    return truncateAndNormalizeWeights(leftMap);
  };
}

/** Quintic step centered at `at` with half-width `half`. */
function ramp(x: number, at: number, half: number): number {
  return smoothstep5((x - (at - half)) / (2 * half));
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

/** Projection fraction `t` (unclamped) and perpendicular distance to segment AB. */
function projectSegment(
  p: AutoMovieVector3Tuple,
  a: AutoMovieVector3Tuple,
  b: AutoMovieVector3Tuple,
): { t: number; length: number; dist: number } {
  const abx: number = b[0] - a[0];
  const aby: number = b[1] - a[1];
  const abz: number = b[2] - a[2];
  const lenSq: number = abx * abx + aby * aby + abz * abz;
  const length: number = Math.sqrt(lenSq);
  if (length <= 1e-9) {
    return {
      t: 0,
      length: 0,
      dist: Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]),
    };
  }
  const apx: number = p[0] - a[0];
  const apy: number = p[1] - a[1];
  const apz: number = p[2] - a[2];
  const t: number = (apx * abx + apy * aby + apz * abz) / lenSq;
  const tc: number = t < 0 ? 0 : t > 1 ? 1 : t;
  const dx: number = apx - tc * abx;
  const dy: number = apy - tc * aby;
  const dz: number = apz - tc * abz;
  return { t, length, dist: Math.hypot(dx, dy, dz) };
}

function addWeight(
  map: Map<AutoMovieSkinJoint, number>,
  joint: AutoMovieSkinJoint,
  w: number,
): void {
  if (w <= 1e-9) return;
  map.set(joint, (map.get(joint) ?? 0) + w);
}

interface ICanonicalContext {
  rig: IHumanDerivedSkinRig;
  pelvis: AutoMovieVector3Tuple;
  spine: AutoMovieVector3Tuple;
  chest: AutoMovieVector3Tuple;
  upperChest: AutoMovieVector3Tuple;
  neck: AutoMovieVector3Tuple;
  head: AutoMovieVector3Tuple;
  eye: AutoMovieVector3Tuple;
  /** Where a lining point, millimetres, is bound and to which bone. */
  lining: ReturnType<typeof prepareHumanMouthLiningBinding>;
  shoulder: AutoMovieVector3Tuple;
  upperArm: AutoMovieVector3Tuple;
  lowerArm: AutoMovieVector3Tuple;
  hand: AutoMovieVector3Tuple;
  upperLeg: AutoMovieVector3Tuple;
  lowerLeg: AutoMovieVector3Tuple;
  foot: AutoMovieVector3Tuple;
  toes: AutoMovieVector3Tuple;
  trunkSpan: number;
  neckSpan: number;
  humerusLen: number;
  forearmLen: number;
  femurLen: number;
  tibiaLen: number;
  chestRadius: number;
  armRadius: number;
}

function buildContext(
  rig: IHumanDerivedSkinRig,
  mouth: IAutoMovieHumanOralAnatomy,
): ICanonicalContext {
  const pos = (j: AutoMovieSkinJoint): AutoMovieVector3Tuple =>
    rig.jointPositions.get(j)!;
  // Canonical +Z side is anatomical RIGHT in right-handed (+X forward, +Y up, +Z right).
  const pelvis = pos("hips");
  const spine = pos("spine");
  const chest = pos("chest");
  const upperChest = pos("upperChest");
  const neck = pos("neck");
  const head = pos("head");
  const eye = pos("rightEye");
  const shoulder = pos("rightShoulder");
  const upperArm = pos("rightUpperArm");
  const lowerArm = pos("rightLowerArm");
  const hand = pos("rightHand");
  const upperLeg = pos("rightUpperLeg");
  const lowerLeg = pos("rightLowerLeg");
  const foot = pos("rightFoot");
  const toes = pos("rightToes");
  const trunkSpan: number = Math.max(0.1, neck[1] - pelvis[1]);
  const neckSpan: number = Math.max(0.05, head[1] - neck[1]);
  const humerusLen: number = Math.max(
    0.1,
    Math.hypot(
      lowerArm[0] - upperArm[0],
      lowerArm[1] - upperArm[1],
      lowerArm[2] - upperArm[2],
    ),
  );
  const forearmLen: number = Math.max(
    0.1,
    Math.hypot(
      hand[0] - lowerArm[0],
      hand[1] - lowerArm[1],
      hand[2] - lowerArm[2],
    ),
  );
  const femurLen: number = Math.max(
    0.1,
    Math.hypot(
      lowerLeg[0] - upperLeg[0],
      lowerLeg[1] - upperLeg[1],
      lowerLeg[2] - upperLeg[2],
    ),
  );
  const tibiaLen: number = Math.max(
    0.1,
    Math.hypot(
      foot[0] - lowerLeg[0],
      foot[1] - lowerLeg[1],
      foot[2] - lowerLeg[2],
    ),
  );
  return {
    rig,
    pelvis,
    spine,
    chest,
    upperChest,
    neck,
    head,
    eye,
    lining: prepareHumanMouthLiningBinding(mouth),
    shoulder,
    upperArm,
    lowerArm,
    hand,
    upperLeg,
    lowerLeg,
    foot,
    toes,
    trunkSpan,
    neckSpan,
    humerusLen,
    forearmLen,
    femurLen,
    tibiaLen,
    // Thorax anatomical skin radius (~92% of GH lateral offset) vs humerus skin radius (~19% of humerus).
    chestRadius: Math.max(0.08, 0.92 * Math.abs(upperArm[2])),
    armRadius: Math.max(0.032, 0.19 * humerusLen),
  };
}

/**
 * Evaluate continuous MPFB2-calibrated axial spine/neck/head/jaw weights at `p`
 * on the canonical `+Z` (anatomical right) side (`z >= 0`).
 *
 * Crossover heights match MPFB2 CC0 `weights.default.json` on HM08:
 * - hips -> spine at u = 0.02 (half 0.14)
 * - spine -> chest at u = 0.28 (half 0.18)
 * - chest -> upperChest at u = 0.66 (half 0.18)
 * - upperChest -> neck at u = 0.96 (half 0.12)
 * - neck -> head at 0.30 of neckSpan above neck base (half 0.22)
 * - the lining past the fornices: its bone's (`prepareHumanMouthLiningBinding`)
 */
function addAxialWeights(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
  scale: number,
  out: Map<AutoMovieSkinJoint, number>,
  lining: boolean,
): void {
  if (scale <= 1e-9) return;
  const u: number = (p[1] - ctx.pelvis[1]) / ctx.trunkSpan;
  const rSpine: number = ramp(u, 0.02, 0.14);
  const rChest: number = ramp(u, 0.28, 0.18);
  const rUpperChest: number = ramp(u, 0.66, 0.18);
  const rNeck: number = ramp(u, 0.96, 0.12);
  const vNeck: number = (p[1] - ctx.neck[1]) / ctx.neckSpan;
  const rHead: number = ramp(vNeck, 0.3, 0.22);

  const wHips: number = 1 - rSpine;
  const wSpine: number = rSpine * (1 - rChest);
  const wChest: number = rChest * (1 - rUpperChest);
  const wUpperChest: number = rUpperChest * (1 - rNeck);
  const wNeck: number = rNeck * (1 - rHead);
  const wHeadTotal: number = rNeck * rHead;

  addWeight(out, "hips", scale * wHips);
  addWeight(out, "spine", scale * wSpine);
  addWeight(out, "chest", scale * wChest);
  addWeight(out, "upperChest", scale * wUpperChest);
  addWeight(out, "neck", scale * wNeck);

  if (wHeadTotal <= 1e-9) return;
  const share: number = lining
    ? ctx.lining([p[0] * 1000, p[1] * 1000, p[2] * 1000])
        .share
    : 0;
  addWeight(out, "head", scale * wHeadTotal * (1 - share));
  addWeight(out, "jaw", scale * wHeadTotal * share);
}

/**
 * Continuous shoulder-girdle (clavicle/trapezius/acromion) share on the
 * upper-lateral torso and proximal shoulder, calibrated to MPFB2 CC0
 * `clavicle + shoulder01` (`dy in [-0.02, +0.08]`, `z in [0.04, 0.21]`).
 */
function shoulderGirdleShare(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
): number {
  const lat: number = ramp(
    p[2],
    ctx.upperArm[2] * 0.48,
    ctx.upperArm[2] * 0.28,
  );
  const aboveBottom: number = ramp(
    p[1] - (ctx.upperArm[1] - 0.1 * ctx.humerusLen),
    0,
    0.1 * ctx.humerusLen,
  );
  const belowNeck: number =
    1 - ramp(p[1] - (ctx.neck[1] + 0.025), 0, 0.04);
  return lat * aboveBottom * belowNeck * 0.72;
}

/**
 * Shared MPFB2-calibrated shoulder/arm share (`0` = trunk/clavicle, `1` = arm)
 * evaluated identically across `trunk`, `root.arm` and `arm`.
 *
 * Matches MPFB2 CC0 `weights.default.json` on HM08 across all three armscye
 * zones:
 * - Top/deltoid (`dy > 0`): 50% arm at `dz = -0.015 m`, half-width `0.060 m`
 *   so `upperChest -> shoulder -> upperArmTwist` flows with zero acromion step.
 * - Anterior/posterior (`dy ~ 0`): 50% arm at `dz = -0.018 m`, half-width `0.050 m`.
 * - Axilla (`dy < -0.02 m`): 50% arm at `dz = -0.012 m`, tighter half-width `0.032 m`
 *   (89% at `dz = 0`, 98% at `dz = +2 cm`, 4% on lateral ribcage at `dz = -4 cm`).
 * Below the axillary floor (`dy < -0.32 * humerusLen`), only vertices physically
 * outside the lateral ribcage (on the hanging arm) take arm weight.
 */
function shoulderArmShare(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
): number {
  const ua = projectSegment(p, ctx.upperArm, ctx.lowerArm);
  const la = projectSegment(p, ctx.lowerArm, ctx.hand);
  const dArm: number = Math.min(ua.dist, la.dist);
  const trunkBot: AutoMovieVector3Tuple = [
    ctx.chest[0],
    ctx.chest[1] - 0.18 * ctx.trunkSpan,
    0,
  ];
  const dTrunk: number = projectSegment(p, trunkBot, ctx.neck).dist;

  const dy: number = p[1] - ctx.upperArm[1];
  const dz: number = p[2] - ctx.upperArm[2];

  // Smoothly slope the lateral crossover outward as height drops below the GH joint:
  // - Above GH (deltoid cap): crossover sits slightly medial (-0.015 m) so acromion flows seamlessly.
  // - Below GH (axillary fold): crossover slopes outward (+0.90 * (-dy)) so lateral chest skin
  //   directly beneath the shoulder pivot stays on the trunk instead of swinging out on an 8 cm arc.
  const armScale: number = ctx.humerusLen / 0.27;
  const topFrac: number = ramp(dy, 0.0, 0.045);
  const dz50: number =
    -0.015 * armScale + 1.05 * Math.max(0, -dy);
  const dzHalf: number = (0.028 + 0.028 * topFrac) * armScale;
  const ringShare: number = ramp(dz, dz50, dzHalf);

  // Below the axillary crease (dy < -0.22 * humerusLen), the torso wall stays 100% trunk
  // while the physically separated hanging arm (dArm/R_arm < dTrunk/R_chest) keeps 100% arm.
  const aboveAxilla: number = ramp(
    dy - -0.22 * ctx.humerusLen,
    0,
    0.075 * ctx.humerusLen,
  );
  const normalizedMargin: number =
    dTrunk / ctx.chestRadius - dArm / ctx.armRadius;
  const distalArmGate: number = ramp(normalizedMargin, 0.15, 0.45);
  const verticalGate: number = Math.max(aboveAxilla, distalArmGate);

  // Cap upper bound smoothly above the neck/trapezius crest.
  const belowCrown: number =
    1 - ramp(p[1] - (ctx.neck[1] + 0.04), 0, 0.04);

  return ringShare * verticalGate * belowCrown;
}

/**
 * Evaluate continuous right-side arm/shoulder weights (clavicle ->
 * upperArmTwist -> upperArm -> lowerArmTwist -> lowerArm -> hand) calibrated to
 * MPFB2 CC0 `weights.default.json`.
 */
function addArmWeights(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
  armShare: number,
  out: Map<AutoMovieSkinJoint, number>,
): void {
  if (armShare <= 1e-9) return;
  const ua = projectSegment(p, ctx.upperArm, ctx.lowerArm);
  const la = projectSegment(p, ctx.lowerArm, ctx.hand);

  // Proximal deltoid / acromion transition: smooth clavicle -> upperArmTwist blend across dz in [-0.03, +0.05].
  const dz: number = p[2] - ctx.upperArm[2];
  const pastDeltoid: number = ramp(dz, 0.005, 0.048);
  const clavShare: number =
    (1 - pastDeltoid) *
    ramp(p[1] - (ctx.upperArm[1] - 0.04 * ctx.humerusLen), 0, 0.08 * ctx.humerusLen) *
    0.55;
  const distalArmShare: number = Math.max(0, 1 - clavShare);
  addWeight(out, "rightShoulder", armShare * clavShare);

  // Elbow split (MPFB2 elbow crossover: smooth 10 cm span centered at elbow joint).
  const elbowSigned: number = (ua.t - 1) * ctx.humerusLen;
  const pastElbow: number = ramp(elbowSigned, 0, 0.15 * ctx.humerusLen);

  // Wrist split (MPFB2 wrist crossover centered at wrist, half-width 0.12 of forearm).
  const wristSigned: number = (la.t - 1) * ctx.forearmLen;
  const pastWrist: number = ramp(wristSigned, 0, 0.12 * ctx.forearmLen);

  // Upper-arm twist gradient (MPFB2 upperarm01 -> upperarm02: 50% at t=0.22, 100% by t=0.60).
  const uaTwistDistal: number = ramp(ua.t, 0.22, 0.3);
  const wUaTotal: number = distalArmShare * (1 - pastElbow);
  addWeight(
    out,
    "rightUpperArmTwist",
    armShare * wUaTotal * (1 - uaTwistDistal),
  );
  addWeight(out, "rightUpperArm", armShare * wUaTotal * uaTwistDistal);

  // Forearm pronation/supination gradient (MPFB2 lowerarm01 -> lowerarm02: linear 0.05..0.95).
  const laTwistDistal: number = ramp(la.t, 0.5, 0.45);
  const wLaTotal: number = distalArmShare * pastElbow * (1 - pastWrist);
  addWeight(
    out,
    "rightLowerArmTwist",
    armShare * wLaTotal * (1 - laTwistDistal),
  );
  addWeight(out, "rightLowerArm", armShare * wLaTotal * laTwistDistal);

  // Hand share past wrist.
  addWeight(
    out,
    "rightHand",
    armShare * distalArmShare * pastElbow * pastWrist,
  );
}

/**
 * Shared 4-quadrant MPFB2-calibrated hip/leg share (`0` = hips/pelvis, `1` = leg)
 * evaluated identically across `trunk`, `band.leg` and `leg` so the trochanter,
 * inguinal crease, gluteal fold and perineal midline have zero seam discontinuity.
 *
 * Crossover heights match MPFB2 CC0 `weights.default.json` on HM08:
 * - Lateral trochanter: +0.05 * femurLen above hip joint
 * - Anterior inguinal line: +0.01 * femurLen
 * - Posterior gluteal fold: -0.055 * femurLen
 * - Medial groin: -0.10 * femurLen, smoothly tapering to hips only at the
 *   true sagittal perineal raphe (z < 18 mm).
 */
function hipLegShare(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
): number {
  const lat: number = clamp(
    (p[2] - ctx.upperLeg[2]) / (0.16 * ctx.femurLen),
    -1,
    1,
  );
  const ap: number = clamp(
    (p[0] - ctx.upperLeg[0]) / (0.18 * ctx.femurLen),
    -1,
    1,
  );
  const dy50: number =
    ctx.femurLen *
    (0.005 +
      0.048 * Math.max(0, lat) -
      0.095 * Math.max(0, -lat) +
      0.012 * Math.max(0, ap) -
      0.055 * Math.max(0, -ap));
  const dy: number = p[1] - ctx.upperLeg[1];
  const vertLeg: number = ramp(dy50 - dy, 0, 0.21 * ctx.femurLen);
  // Keep the sagittal perineal midline strictly on hips (0% bilateral leg blend)
  // so wide leg abduction never pulls the perineum downward into a V-spike.
  const offRaphe: number = ramp(p[2], 0.022, 0.02);
  return vertLeg * offRaphe;
}

/**
 * Evaluate continuous right-side leg/knee/ankle/foot/toes weights calibrated to
 * MPFB2 CC0 `weights.default.json`.
 */
function addLegWeights(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
  legShare: number,
  out: Map<AutoMovieSkinJoint, number>,
): void {
  if (legShare <= 1e-9) return;
  const ul = projectSegment(p, ctx.upperLeg, ctx.lowerLeg);
  const ll = projectSegment(p, ctx.lowerLeg, ctx.foot);

  // MPFB2-calibrated anterior (patella) vs posterior (popliteal) knee crossover:
  // Anterior shifts slightly distal (-0.075 * femurLen, half 0.15 * femurLen) so the
  // patella glides smoothly with the femur; posterior centers at -0.045 * femurLen
  // (half 0.135 * femurLen) to eliminate sharp popliteal V-pinching on deep bends.
  const apKnee: number = ramp(p[0] - ctx.lowerLeg[0], 0, 0.035);
  const kneeCenter: number = (0.045 + 0.03 * apKnee) * ctx.femurLen;
  const kneeHalf: number = (0.135 + 0.015 * apKnee) * ctx.femurLen;
  const kneeSigned: number = (ul.t - 1) * ctx.femurLen;
  const pastKnee: number = ramp(kneeSigned, kneeCenter, kneeHalf);

  // Ankle crossover centered at ankle joint (MPFB2 half-width 0.10 of tibia).
  const ankleSigned: number = (ll.t - 1) * ctx.tibiaLen;
  const pastAnkle: number = ramp(ankleSigned, 0, 0.1 * ctx.tibiaLen);

  // Toe ball crossover at metatarsophalangeal line (half-width 18 mm).
  const pastBall: number = ramp(p[0] - ctx.toes[0], 0, 0.018);

  // Thigh twist gradient (MPFB2 upperleg01 -> upperleg02: 50% at t=0.30, 100% by t=0.80).
  const ulTwistDistal: number = ramp(ul.t, 0.3, 0.35);
  const wUlTotal: number = 1 - pastKnee;
  addWeight(
    out,
    "rightUpperLegTwist",
    legShare * wUlTotal * (1 - ulTwistDistal),
  );
  addWeight(out, "rightUpperLeg", legShare * wUlTotal * ulTwistDistal);

  const wLl: number = pastKnee * (1 - pastAnkle);
  addWeight(out, "rightLowerLeg", legShare * wLl);

  const wFootTotal: number = pastKnee * pastAnkle;
  addWeight(out, "rightFoot", legShare * wFootTotal * (1 - pastBall));
  addWeight(out, "rightToes", legShare * wFootTotal * pastBall);
}

/**
 * Evaluate continuous finger or thumb phalanx weights on the canonical `+Z`
 * (right) side, strictly isolated to that digit plus `rightHand` so neighbouring
 * digits never cross-bleed.
 */
function addDigitWeights(
  ctx: ICanonicalContext,
  p: AutoMovieVector3Tuple,
  digit: "Thumb" | "Index" | "Middle" | "Ring" | "Little",
  out: Map<AutoMovieSkinJoint, number>,
): void {
  const b0Name = (
    digit === "Thumb" ? "rightThumbMetacarpal" : `right${digit}Proximal`
  ) as AutoMovieSkinJoint;
  const b1Name = (
    digit === "Thumb" ? "rightThumbProximal" : `right${digit}Intermediate`
  ) as AutoMovieSkinJoint;
  const b2Name = `right${digit}Distal` as AutoMovieSkinJoint;

  const p0 = ctx.rig.jointPositions.get(b0Name)!;
  const p1 = ctx.rig.jointPositions.get(b1Name)!;
  const p2 = ctx.rig.jointPositions.get(b2Name)!;
  const s0 = projectSegment(p, p0, p1);
  const s1 = projectSegment(p, p1, p2);

  // Smoothstep transitions at MCP/CMC (s0.t = 0), PIP/MCP (s0.t = 1), DIP/IP (s1.t = 1).
  const pastMcp: number = ramp(s0.t, 0.0, 0.24);
  const pastPip: number = ramp(s0.t, 1.0, 0.22);
  const pastDip: number = ramp(s1.t, 1.0, 0.22);

  addWeight(out, "rightHand", 1 - pastMcp);
  addWeight(out, b0Name, pastMcp * (1 - pastPip));
  addWeight(out, b1Name, pastMcp * pastPip * (1 - pastDip));
  addWeight(out, b2Name, pastMcp * pastPip * pastDip);
}

/**
 * Evaluate the canonical `+Z`-side (anatomical right) four-influence skin
 * weights for one surface point and its anatomical owner name.
 */
function evaluateCanonicalRight(
  ctx: ICanonicalContext,
  owner: string,
  p: AutoMovieVector3Tuple,
): Map<AutoMovieSkinJoint, number> {
  const out: Map<AutoMovieSkinJoint, number> = new Map();
  const low: string = owner.toLowerCase();

  // 1. Separate eye globes ride their eye bone rigidly.
  if (low.includes("eye.globe")) {
    addWeight(out, "rightEye", 1);
    return out;
  }

  // 2. Cranial appendages (ear/auricle, nose, eyelid pocket) ride head rigidly.
  if (
    low.includes("ear") ||
    low.includes("auricle") ||
    low.includes("nose") ||
    low.includes("nostril") ||
    low.includes("eyelid") ||
    low.includes("eye.pocket")
  ) {
    addWeight(out, "head", 1);
    return out;
  }

  // 3. Dedicated digit owners: strictly isolated to that digit + hand.
  if (low.includes("thumb")) {
    addDigitWeights(ctx, p, "Thumb", out);
    return out;
  }
  if (low.includes("index") && !low.includes("toe")) {
    addDigitWeights(ctx, p, "Index", out);
    return out;
  }
  if (low.includes("middle") && !low.includes("toe")) {
    addDigitWeights(ctx, p, "Middle", out);
    return out;
  }
  if (low.includes("ring") && !low.includes("toe")) {
    addDigitWeights(ctx, p, "Ring", out);
    return out;
  }
  if ((low.includes("pinky") || low.includes("little")) && !low.includes("toe")) {
    addDigitWeights(ctx, p, "Little", out);
    return out;
  }

  // 4. Hand / palm: blends wrist <-> hand <-> closest finger root near MCP webs.
  if (low.includes("hand") || low.includes("palm")) {
    const la = projectSegment(p, ctx.lowerArm, ctx.hand);
    const wristSigned: number = (la.t - 1) * ctx.forearmLen;
    const handShare: number = ramp(wristSigned, 0, 0.12 * ctx.forearmLen);
    if (handShare < 1) {
      addWeight(out, "rightLowerArm", 1 - handShare);
    }
    const digitBases: readonly [
      "Thumb" | "Index" | "Middle" | "Ring" | "Little",
      AutoMovieSkinJoint,
      AutoMovieSkinJoint,
    ][] = [
      ["Thumb", "rightThumbMetacarpal", "rightThumbProximal"],
      ["Index", "rightIndexProximal", "rightIndexIntermediate"],
      ["Middle", "rightMiddleProximal", "rightMiddleIntermediate"],
      ["Ring", "rightRingProximal", "rightRingIntermediate"],
      ["Little", "rightLittleProximal", "rightLittleIntermediate"],
    ];
    let digitTotal: number = 0;
    const digitPull: [AutoMovieSkinJoint, number][] = [];
    for (const [, b0, b1] of digitBases) {
      const p0 = ctx.rig.jointPositions.get(b0)!;
      const p1 = ctx.rig.jointPositions.get(b1)!;
      const seg = projectSegment(p, p0, p1);
      const pull: number =
        ramp(seg.t, 0.0, 0.25) * (1 - ramp(seg.dist, 0.015, 0.012));
      if (pull > 1e-6) {
        digitPull.push([b0, pull]);
        digitTotal += pull;
      }
    }
    if (digitTotal > 1e-6) {
      const clamped: number = Math.min(1, digitTotal);
      addWeight(out, "rightHand", handShare * (1 - clamped));
      for (const [b0, pull] of digitPull)
        addWeight(out, b0, handShare * clamped * (pull / digitTotal));
    } else {
      addWeight(out, "rightHand", handShare);
    }
    return out;
  }

  // 5. Foot and toes: strictly isolated to lowerLeg -> foot -> toes.
  if (low.includes("foot") || low.includes("toe")) {
    addLegWeights(ctx, p, 1, out);
    return out;
  }

  // 6. Breasts ride chest/upperChest cleanly without upper-arm abduction bleed.
  if (low.includes("breast")) {
    addAxialWeights(ctx, p, 1, out, false);
    return out;
  }

  // 7. Arm and trunk-arm join: geodesic-aware shoulder contest + girdle + arm chain.
  // Distinguishes the distal arm tube from the proximal shoulder collar so inner
  // biceps/triceps vertices never borrow trunk weights across the axillary air gap.
  if (
    low.includes("arm") ||
    low.includes("humerus") ||
    low.includes("forearm")
  ) {
    const share: number = shoulderArmShare(ctx, p);
    const ua = projectSegment(p, ctx.upperArm, ctx.lowerArm);
    const isShoulderCollar: boolean =
      low.includes("root.") || low.includes("join.") || low.includes("band.");
    const alongArm: number = isShoulderCollar ? 0 : ramp(ua.t, 0.06, 0.14);
    const effectiveArm: number = Math.max(share, alongArm);
    const trunkRem: number = 1 - effectiveArm;
    const girdle: number = trunkRem * shoulderGirdleShare(ctx, p);
    addAxialWeights(ctx, p, trunkRem - girdle, out, false);
    addWeight(out, "rightShoulder", girdle);
    addArmWeights(ctx, p, effectiveArm, out);
    return out;
  }

  // 8. Leg and trunk-leg join: identical continuous 4-quadrant hip field across trunk & leg.
  if (
    low.includes("leg") ||
    low.includes("thigh") ||
    low.includes("shin") ||
    low.includes("calf") ||
    low.includes("femur") ||
    low.includes("tibia")
  ) {
    const share: number = hipLegShare(ctx, p);
    // Free leg shaft separates across the inter-thigh air gap below the crotch;
    // hip collar (`band.leg`) stays strictly on the continuous 4-quadrant field.
    const isHipCollar: boolean =
      low.includes("band.") || low.includes("join.") || low.includes("root.");
    const ul = projectSegment(p, ctx.upperLeg, ctx.lowerLeg);
    const alongLeg: number = isHipCollar
      ? ramp(ul.t, 0.42, 0.16)
      : ramp(ul.t, 0.25, 0.11);
    const effectiveLeg: number = Math.max(share, alongLeg);
    addAxialWeights(ctx, p, 1 - effectiveLeg, out, false);
    addLegWeights(ctx, p, effectiveLeg, out);
    return out;
  }

  // 9. Trunk, head, neck, mouth and general midline surfaces:
  // identical continuous shoulder, clavicle-girdle and hip fields matching the limb joins.
  const armPull: number =
    p[1] > ctx.upperArm[1] - 0.42 * ctx.humerusLen && p[1] < ctx.neck[1] + 0.08
      ? shoulderArmShare(ctx, p)
      : 0;
  const legPull: number =
    p[1] < ctx.upperLeg[1] + 0.32 * ctx.femurLen ? hipLegShare(ctx, p) : 0;
  const limbSum: number = Math.min(1, armPull + legPull);
  const armW: number =
    armPull + legPull > 1e-9 ? (limbSum * armPull) / (armPull + legPull) : 0;
  const legW: number =
    armPull + legPull > 1e-9 ? (limbSum * legPull) / (armPull + legPull) : 0;
  const trunkRem: number = 1 - limbSum;
  const girdle: number =
    p[1] > ctx.upperArm[1] - 0.3 * ctx.humerusLen && p[1] < ctx.neck[1] + 0.08
      ? trunkRem * shoulderGirdleShare(ctx, p)
      : 0;
  addAxialWeights(
    ctx,
    p,
    trunkRem - girdle,
    out,
    HUMAN_MOUTH_LINING_OWNERS.has(owner),
  );
  addWeight(out, "rightShoulder", girdle);
  addArmWeights(ctx, p, armW, out);
  addLegWeights(ctx, p, legW, out);
  return out;
}
