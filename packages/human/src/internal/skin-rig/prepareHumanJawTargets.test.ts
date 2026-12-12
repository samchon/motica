import assert from "node:assert/strict";
import { AutoMovieEngineSkinning } from "@automovie/engine";
import { describe, test } from "vitest";
import type {
  AutoMovieQuaternionTuple,
  IAutoMovieHumanToothPlacement,
  IAutoMovieMeshMorphTarget,
} from "@automovie/interface";

import type { IHumanFaceUnitsFollowers } from "../face-units/IHumanFaceUnitsFollowers";
import type { IHumanRigidMotion } from "../face-units/IHumanRigidMotion";
import type { IHumanJawRig } from "./IHumanJawRig";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { HUMAN_MOUTH_PRIOR_MUCOSA } from "../head/mouth-prior/HUMAN_MOUTH_PRIOR_MUCOSA";
import { humanToothLabialProfile } from "../head/mouth-construction/humanToothLabialProfile";
import { fillHumanMouthLining } from "./fillHumanMouthLining";
import { prepareHumanJawRedistribution } from "./prepareHumanJawRedistribution";
import { prepareHumanJawTargets } from "./prepareHumanJawTargets";
import { prepareHumanLipContact } from "./prepareHumanLipContact";
import { prepareHumanOralTransfer } from "./prepareHumanOralTransfer";

const NO_FOLLOWERS: IHumanFaceUnitsFollowers = {
  vertices: new Int32Array(0),
  starts: Int32Array.of(0),
  leaders: new Int32Array(0),
  weights: new Float64Array(0),
};

/** A turn by `degrees` about the unit `axis`. */
const turn = (
  axis: readonly [number, number, number],
  degrees: number,
): AutoMovieQuaternionTuple => {
  const half: number = (degrees * Math.PI) / 360;
  return [
    axis[0] * Math.sin(half),
    axis[1] * Math.sin(half),
    axis[2] * Math.sin(half),
    Math.cos(half),
  ];
};

/** The rotation matrix of a unit quaternion, row-major. */
const matrix = (q: AutoMovieQuaternionTuple): number[] => {
  const [x, y, z, w] = q;
  return [
    1 - 2 * (y * y + z * z),
    2 * (x * y - z * w),
    2 * (x * z + y * w),
    2 * (x * y + z * w),
    1 - 2 * (x * x + z * z),
    2 * (y * z - x * w),
    2 * (x * z - y * w),
    2 * (y * z + x * w),
    1 - 2 * (x * x + y * y),
  ];
};

const apply = (m: readonly number[], p: readonly number[]): number[] =>
  [0, 1, 2].map(
    (a: number): number =>
      m[3 * a]! * p[0]! + m[3 * a + 1]! * p[1]! + m[3 * a + 2]! * p[2]!,
  );

/** The target's shift at a vertex, zero where it lists none. */
const shiftOf = (target: IAutoMovieMeshMorphTarget, v: number): number[] => {
  const r: number = target.indices!.indexOf(v);
  return r === -1
    ? [0, 0, 0]
    : [0, 1, 2].map((a: number): number => target.positions[3 * r + a]!);
};

/** Store a shift as a sparse target, without normals. */
const shape = (
  shift: Float64Array,
  moved: readonly number[],
): { indices: number[]; positions: number[]; normals: number[] } => ({
  indices: [...moved],
  positions: moved.flatMap((v: number): number[] => [
    shift[3 * v]!,
    shift[3 * v + 1]!,
    shift[3 * v + 2]!,
  ]),
  normals: moved.flatMap((): number[] => [0, 0, 0]),
});

const PIVOT: [number, number, number] = [0.01, 1.52, 0];
const SIDE: AutoMovieQuaternionTuple = turn([0.6, 0.8, 0], 6);
const OPEN: AutoMovieQuaternionTuple = turn([0, 0, -1], 20);
const JAW: IHumanJawRig = {
  pivot: PIVOT,
  incisor: [0.1, 1.49, 0],
  facialJaw: [0.02, 1.5, 0],
  headTurn: 0,
  reach: 0.095,
  flexionLimit: 32,
  channels: [
    {
      channel: "jawOpen",
      flexion: 20,
      abduction: 0,
      twist: 0,
      rotation: OPEN,
      residual: [0, 0, 0],
      incisorShift: [-0.01, -0.03, 0],
    },
    {
      channel: "jawLeft",
      flexion: 0,
      abduction: 6,
      twist: 0,
      rotation: SIDE,
      residual: [0.004, -0.001, -0.002],
      incisorShift: [0.004, 0, -0.008],
    },
  ],
};

/** Three vertices about the chin, rest metres, and their jaw weights. */
const POSITIONS: number[] = [0.09, 1.47, 0.01, 0.1, 1.5, -0.02, 0.08, 1.46, 0];
const WEIGHTS: Float64Array = Float64Array.of(1, 0.5, 0);

describe("the jaw share across the oral patch", (): void => {
  /**
   * @evidence contracts/development/testing.md#independent-expectations Two translated sheets have the same area and the same material paths when the endpoints are exchanged. Reversing a uniform opening must reverse the transferred displacement.
   * @evidence contracts/development/testing.md#behavioral-verification Fit a near-contact pair both from the closed state and from the separated state. Compare the stored motion at each corner.
   */
  test("opening and closing use the same material neighbours", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace(1);
    const x: number = mouth.vestibule.x / 1000;
    const y: number = mouth.stomion / 1000;
    const h: number = HUMAN_MOUTH_PRIOR_MUCOSA / 1000;
    function transfer(reverse: boolean): Float64Array {
      const positions: number[] = [];
      const moves: number[] = [];
      for (const side of [-1, 1])
        for (const [u, v] of [[0, -h], [0, h], [h, 0]] as const) {
          positions.push(x + u, y + side * (reverse ? h : 0), v);
          moves.push(0, (reverse ? -side : side) * h, 0);
        }
      const opening: Float64Array = Float64Array.from(moves);
      const fit: ReturnType<typeof prepareHumanOralTransfer> = prepareHumanOralTransfer({
        positions, indices: [0, 1, 2, 3, 5, 4], mouth, opening, pivot: [x, y, 0],
        jawWeights: new Float64Array(6), lining: new Uint8Array(6), liningField: null,
      });
      assert.ok(fit);
      fit.apply(opening, (p: readonly number[], out: number[]): void => {
        for (let a: number = 0; a < 3; ++a) out[a] = p[a]!;
      });
      return opening;
    }
    const forward: Float64Array = transfer(false);
    const backward: Float64Array = transfer(true);
    for (let k: number = 0; k < forward.length; ++k)
      assert.ok(Math.abs(forward[k]! + backward[k]!) < 1e-12);
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations Two quarter shares of one joint outweigh every other influence even when the jaw keeps its current share.
   * @evidence contracts/development/testing.md#behavioral-verification Combine a repeated primary entry and inspect all four influence slots.
   */
  test("keeps the dominant joint first when merging a split influence", (): void => {
    const bones: number[] = [2, 0, 0, 1];
    const weights: number[] = [0.375, 0.25, 0.25, 0.125];
    const bind: (vertex: number, share: number) => number =
      prepareHumanJawRedistribution(0, 1, bones, weights);
    assert.equal(bind(0, 0.125), 0.125);
    assert.deepEqual(bones, [0, 2, 1, 0]);
    assert.deepEqual(weights, [0.5, 0.375, 0.125, 0]);
  });

  test("includes the primary joint's normalization remainder", (): void => {
    const bones: number[] = [1, 0, 1, 1];
    const weights: number[] = [0.75, 0.25 - Number.EPSILON, 0, Number.EPSILON];
    const bind: (vertex: number, share: number) => number =
      prepareHumanJawRedistribution(0, 1, bones, weights);
    assert.equal(bind(0, 0.5), 0.5);
    assert.deepEqual(weights, [0.5, 0.5, 0, 0]);
  });

  test("preserves other bone weights and returns only a storable share", (): void => {
    const bones: number[] = [0, 2, 0, 0, 1, 2, 3, 4, 0, 1, 2, 3];
    const weights: number[] = [0.75, 0.25, 0, 0, 0.5, 0.25, 0.125, 0.125, 0.5, 0.25, 0.125, 0.125];
    const bind: (vertex: number, share: number) => number =
      prepareHumanJawRedistribution(0, 1, bones, weights);
    assert.equal(bind(0, 0.5), 0.5);
    assert.equal(bind(1, 0.25), 0.5);
    assert.equal(bind(2, 1), 0.75);
    assert.deepEqual(bones, [1, 2, 0, 0, 1, 2, 3, 4, 1, 2, 3, 0]);
    assert.deepEqual(weights, [0.5, 0.25, 0.25, 0, 0.5, 0.25, 0.125, 0.125, 0.75, 0.125, 0.125, 0]);
  });
});

/** The jaw's turn about the pivot, then `slide`, applied to `p`. */
const about = (
  q: AutoMovieQuaternionTuple,
  slide: readonly number[],
  p: readonly number[],
): number[] => {
  const turned: number[] = apply(
    matrix(q),
    [0, 1, 2].map((a: number): number => p[a]! - PIVOT[a]!),
  );
  return [0, 1, 2].map(
    (a: number): number => turned[a]! + PIVOT[a]! + slide[a]!,
  );
};

describe("prepareHumanJawTargets", (): void => {
  /**
   * @evidence contracts/development/testing.md#behavioral-verification Pull a chin triangle over a raised point of the attached lining. Repeat at two anatomical scales with the same tissue clearance.
   * @evidence contracts/development/testing.md#independent-expectations The three equally spaced corners surround the peak. Even if all three individually clear their nearest wall, their barycentre must stay in front of the peak.
   */
  test("the skin spanning a raised lining stays outside it during speech", (): void => {
    for (const scale of [0.9, 1.1]) {
      const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace(scale);
      const x: number = mouth.vestibule.x / 1000;
      const y: number = (mouth.stomion - 3 * mouth.lower) / 1000;
      const r: number = HUMAN_MOUTH_PRIOR_MUCOSA / 2000;
      const positions: number[] = [x, y, 0];
      for (const offset of [-r, r / 4])
        for (let i: number = 0; i < 3; ++i) {
          const angle: number = 2 * Math.PI * i / 3;
          positions.push(x + offset, y + r * Math.cos(angle), r * Math.sin(angle));
        }
      const opening: IHumanJawRig.IMotion = {
        ...JAW.channels[0]!, rotation: [0, 0, 0, 1], incisorShift: [0, 0, 0],
      };
      const speech: IHumanJawRig.IMotion = {
        ...opening, channel: "viseme_FF", flexion: 0,
      };
      const targets: IAutoMovieMeshMorphTarget[] = prepareHumanJawTargets({
        jaw: { ...JAW, channels: [opening, speech] }, method: "dual-quaternion", mouth,
        positions, indices: [0, 2, 1, 0, 3, 2, 0, 1, 3, 4, 5, 6],
        jawWeights: new Float64Array(7).fill(1),
        carried: [{
          name: speech.channel, indices: [4, 5, 6],
          positions: [-r, 0, 0, -r, 0, 0, -r, 0, 0], normals: null,
        }],
        motions: new Map(), lining: [0, 1, 2, 3], followers: NO_FOLLOWERS, shape,
      });
      const target: IAutoMovieMeshMorphTarget = targets.find(
        (t: IAutoMovieMeshMorphTarget): boolean => t.name === speech.channel,
      )!;
      const mean: number = [4, 5, 6].reduce(
        (sum: number, v: number): number => sum + shiftOf(target, v)[0]!, 0,
      ) / 3;
      assert.deepEqual(shiftOf(target, 0), [0, 0, 0]);
      assert.ok(mean < 0 && mean > -r / 4, `skin clearance ${1000 * (r / 4 + mean)} mm`);
    }
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations A fixed upper lip has no jaw translation. Its first lining edge retains its rest vector under an upper shift and when a second target omits that shift.
   * @evidence contracts/development/testing.md#behavioral-verification Store two channels in order from one rim with a welded copy, no jaw weight and no free interior.
   */
  test("a stationary upper rim clears the preceding channel on every lining copy", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
    const positions: number[] = [
      100, 1509, 0, 100, 1507, 0, 90, 1508, -25, 90, 1508, 25,
      99, 1509, 0, 99, 1509, 0,
    ].map((value: number): number => value / 1000);
    const liningField: ReturnType<typeof fillHumanMouthLining> = fillHumanMouthLining({
      positions, mouth,
      indices: [0, 2, 4, 0, 5, 3],
      coordinates: [0, 1, 0, 0, -1, 0, 0, 0, -1, 0, 0, 1, 1, 1, 0, 1, 1, 0],
      owners: ["trunk", "band.mouth"],
      coincident: Int32Array.of(0, 1, 2, 3, 4, 4),
      crease: new Map([[4, 0]]),
      boneIndices: new Array<number>(24).fill(0),
      weights: Array.from({ length: 24 }, (_: unknown, i: number): number => Number(i % 4 === 0)),
    });
    const names: string[] = ["viseme_aa", "viseme_E"];
    const channels: IHumanJawRig.IMotion[] = names.map((channel: string): IHumanJawRig.IMotion => ({
      ...JAW.channels[0]!, channel, flexion: 0, rotation: [0, 0, 0, 1], incisorShift: [0, 0, 0],
    }));
    const targets: IAutoMovieMeshMorphTarget[] = prepareHumanJawTargets({
      jaw: { ...JAW, channels }, method: "linear", positions, mouth,
      jawWeights: new Float64Array(6),
      carried: names.map((name: string, i: number): IAutoMovieMeshMorphTarget => ({
        name, indices: [i], positions: [0, i === 0 ? 0.001 : -0.001, 0], normals: null,
      })),
      motions: new Map(), lining: [4, 5], liningField,
      rimSides: Int8Array.of(1, -1, 1, 1, 0, 0),
      lipContact: (): number => mouth.stomion,
      followers: NO_FOLLOWERS, shape,
    });
    for (const v of [0, 4, 5]) {
      assert.ok(Math.abs(shiftOf(targets[0]!, v)[1]! - 0.001) < 1e-12);
      assert.deepEqual(shiftOf(targets[1]!, v), [0, 0, 0]);
    }
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations When the donor lower rim already travels with this incisor, the transfer at the upper centre and the corners is the identity. Both lips must meet at each moving corner.
   * @evidence contracts/development/testing.md#behavioral-verification Change the donor's upper and lateral motion and the recipient's width independently. Evaluate the stored corrective after skinning.
   */
  test("opening keeps the fitted donor's lip landmarks at matching travel", (): void => {
    for (const scale of [0.9, 1.1]) {
      const { mouth } = createHumanSkinTubeFace();
      const width: number = mouth.width * scale;
      const positions: number[] = [0, 0, -width, -width, width, width].flatMap(
        (z: number): number[] => [mouth.front / 1000, mouth.stomion / 1000, z / 1000],
      );
      const corner: number[] = [-0.006, -0.012, 0.002 * scale];
      const opposite: number[] = [corner[0]!, corner[1]!, -corner[2]!];
      const shifts: number[][] = [
        [0, -0.001 * scale, 0], [...JAW.channels[0]!.incisorShift],
        corner, corner, opposite, opposite,
      ];
      const target: IAutoMovieMeshMorphTarget = prepareHumanJawTargets({
        jaw: JAW,
        method: "linear",
        positions,
        jawWeights: Float64Array.of(0, 1, 0, 1, 0, 1),
        carried: [{
          name: "jawOpen", indices: [0, 1, 2, 3, 4, 5],
          positions: shifts.flat(), normals: null,
        }],
        motions: new Map(),
        mouth: { ...mouth, width },
        lining: [],
        rimSides: Int8Array.of(1, -1, 1, -1, 1, -1),
        lipContact: (): number => mouth.stomion,
        followers: NO_FOLLOWERS,
        shape,
      })[0]!;
      shifts.forEach((expected: number[], v: number): void => {
        const rest: number[] = positions.slice(3 * v, 3 * v + 3);
        const moved: number[] = shiftOf(target, v).map((d, k) => d + rest[k]!);
        const posed: number[] = v % 2 === 0 ? moved : about(OPEN, [0, 0, 0], moved);
        for (let k: number = 0; k < 3; ++k)
          assert.ok(Math.abs(posed[k]! - rest[k]! - expected[k]!) < 1e-10,
            `landmark ${v}, axis ${k}: ${posed[k]! - rest[k]!} vs ${expected[k]}`);
      });
    }
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations At halfway along VocalTractLab's rational quadratic the three homogeneous weights are 1, 3 and 1. Only the corner is common to the lips. Four fifths of the central opening remain.
   * @evidence contracts/development/testing.md#behavioral-verification Measure separation after turning the lower lip. Only one upper midpoint occurs in the donor. Both must follow the common path even with zero jaw weight.
   */
  test("the two lip arcs retain their separation halfway to each corner", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
    const front: number = mouth.front / 1000;
    const height: number = mouth.stomion / 1000;
    const width: number = mouth.width / 1000;
    const positions: number[] = [0, 0, -1, 1, -0.5, -0.5, 0.5, 0.5].flatMap(
      (z: number): number[] => [front, height, z * width],
    );
    const target: IAutoMovieMeshMorphTarget = prepareHumanJawTargets({
      jaw: JAW, method: "linear", positions,
      jawWeights: Float64Array.of(0, 1, 0, 0, 0, 1, 0, 1),
      carried: [{
        name: "jawOpen", indices: [4], positions: [0.001, 0, 0], normals: null,
      }],
      motions: new Map(), mouth, lining: [],
      rimSides: Int8Array.of(1, -1, 1, 1, 1, -1, 1, -1),
      lipContact: (): number => mouth.stomion, followers: NO_FOLLOWERS, shape,
    })[0]!;
    const expectedGap: number = -0.8 * JAW.channels[0]!.incisorShift[1];
    const gaps: number[] = [4, 6].map((v: number): number => {
      const upper: number = height + shiftOf(target, v)[1]!;
      const opposite: number = v + 1;
      const start: number = 3 * opposite;
      const lower: number[] = shiftOf(target, opposite).map(
        (d: number, a: number): number => d + positions[start + a]!,
      );
      return upper - about(OPEN, [0, 0, 0], lower)[1]!;
    });
    assert.ok(gaps.every((gap: number): boolean => Math.abs(gap - expectedGap) < 1e-10),
      `halfway gaps ${gaps.join(", ")} m, expected ${expectedGap} m`);
  });

  /**
   * @evidence contracts/development/testing.md#independent-expectations Adding a lateral jaw channel should require no extra reads of a stationary upper lip outside its donor support.
   * @evidence contracts/development/testing.md#behavioral-verification Count reads of the same fixed rest point with and without a lateral channel. Give that channel its own donor and check the stored displacement.
   */
  test("a lateral shift visits a fixed lip only for its own carried target", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
    const x: number = mouth.front / 1000;
    const y: number = mouth.stomion / 1000;
    let reads: number = 0;
    const input: Parameters<typeof prepareHumanJawTargets>[0] = {
      jaw: JAW, method: "linear", mouth,
      positions: {
        length: 6,
        get 0(): number {
          ++reads;
          return x;
        },
        1: y, 2: 0, 3: x, 4: y, 5: 0,
      },
      jawWeights: Float64Array.of(0, 1),
      carried: [], motions: new Map(), lining: [],
      rimSides: Int8Array.of(1, -1), lipContact: (): number => mouth.stomion,
      followers: NO_FOLLOWERS, shape,
    };
    prepareHumanJawTargets({ ...input, jaw: { ...JAW, channels: [JAW.channels[0]!] } });
    const opening: number = reads;
    reads = 0;
    prepareHumanJawTargets(input);
    assert.equal(reads, opening);
    const side: IAutoMovieMeshMorphTarget = prepareHumanJawTargets({
      ...input,
      carried: [{ name: "jawLeft", indices: [0], positions: [0, 0, 0.001], normals: null }],
    })[1]!;
    assert.ok(Math.abs(shiftOf(side, 0)[2]! - 0.001) < 1e-10);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Open a lower rim and the next vertex on its outer surface with the same jaw. Offset the fitted slit by a quarter millimetre so that the construction line lies below both vertices.
   * @evidence contracts/development/testing.md#independent-expectations An edge one tenth of a lining thickness beside the lower rim should remain shorter than one thickness as the mouth opens.
   */
  test("skin immediately below the fitted slit travels with the lower rim", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
    const contact: number = mouth.contact[0]! + 0.25;
    const positions: number[] = [
      mouth.front, contact - 0.02, 0,
      mouth.front + 0.16, contact - 0.14, 0,
      mouth.front, contact + 0.02, 0,
    ].map((x: number): number => x / 1000);
    const rimSides: Int8Array = Int8Array.of(-1, 0, 1);
    const input: Parameters<typeof prepareHumanJawTargets>[0] = {
      jaw: JAW,
      method: "dual-quaternion",
      positions,
      jawWeights: Float64Array.of(1, 1, 0),
      carried: [],
      motions: new Map<string, IHumanRigidMotion>(),
      mouth,
      lipContact: prepareHumanLipContact(positions, rimSides, mouth),
      lining: [],
      rimSides,
      followers: NO_FOLLOWERS,
      shape,
    };
    const open: IAutoMovieMeshMorphTarget = prepareHumanJawTargets(input)[0]!;
    const edge: number[] = [0, 1, 2].map((k: number): number =>
      positions[3 + k]! + shiftOf(open, 1)[k]! - positions[k]! - shiftOf(open, 0)[k]!,
    );
    const length: number = 1000 * Math.hypot(...edge);
    assert.ok(length < HUMAN_MOUTH_PRIOR_MUCOSA, `lower lip edge stretched to ${length} mm`);
  });

  /**
   * The lower free edge should track its own incisors when the mouth opens.
   * At 20 degrees, adding this donor's extra 10 mm of downward travel
   * used to carry the rim 10.058 mm farther down than the incisor.
   *
   * @evidence contracts/development/testing.md#independent-expectations A 10 mm soft-tissue pull on a 10 mm lip consumes its full height. The neutral central rim lies over the lower incisors, and their difference in travel should stay within a mucosal thickness.
   * @evidence contracts/development/testing.md#behavioral-verification The test evaluates the target after the jaw turn, with a donor displacement directed through the lower vestibule.
   */
  test("the lower rim follows the incisor without folding through the vestibule", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
    const rest: number[] = [mouth.front / 1000, mouth.stomion / 1000, 0];
    const input: Parameters<typeof prepareHumanJawTargets>[0] = {
      jaw: JAW,
      method: "dual-quaternion",
      positions: rest,
      jawWeights: Float64Array.of(1),
      carried: [{
        name: "jawOpen",
        indices: [0],
        positions: [0, -mouth.lower / 1000, 0],
        normals: null,
      }],
      motions: new Map<string, IHumanRigidMotion>(),
      mouth,
      lining: [],
      rimSides: Int8Array.of(-1),
      lipContact: (): number => mouth.stomion,
      followers: NO_FOLLOWERS,
      shape,
    };
    const open: IAutoMovieMeshMorphTarget = prepareHumanJawTargets(input)[0]!;
    const delta: number[] = shiftOf(open, 0);
    const point: number[] = rest.map((p: number, k: number): number => p + delta[k]!);
    const posed: number[] = about(OPEN, [0, 0, 0], point);
    const travel: number = posed[1]! - rest[1]!;
    const miss: number = 1000 * Math.abs(travel - JAW.channels[0]!.incisorShift[1]);
    assert.ok(miss < HUMAN_MOUTH_PRIOR_MUCOSA, `lower lip drifted ${miss} mm from the incisor`);
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification Pull two free lining layers back through the placed incisor with the same speech shift, at two different face sizes.
   * @evidence contracts/development/testing.md#independent-expectations The labial extreme of a held crown section bounds the lip from behind. The inner and outer points must stay ordered and the donor still compresses the tissue.
   */
  test("the inner lip compresses against the placed upper incisor in speech", (): void => {
    for (const scale of [0.9, 1.1]) {
      const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace(scale);
      const tooth: IAutoMovieHumanToothPlacement = mouth.teeth[0]!;
      assert.equal(tooth.name, "upper.right.centralIncisor");
      const [front, height]: [number, number] = humanToothLabialProfile(tooth).reduce(
        (a: [number, number], b: [number, number]): [number, number] => a[0] > b[0] ? a : b,
      );
      const gap: number = HUMAN_MOUTH_PRIOR_MUCOSA;
      const positions: number[] = [gap, 2 * gap].flatMap((distance: number): number[] =>
        [(front + distance) / 1000, height / 1000, tooth.neck[2] / 1000]);
      const retreat: number = -3 * gap / 1000;
      const motion: IHumanJawRig.IMotion = {
        ...JAW.channels[0]!, channel: "viseme_FF", flexion: 0,
        rotation: [0, 0, 0, 1], incisorShift: [0, 0, 0],
      };
      const target: IAutoMovieMeshMorphTarget = prepareHumanJawTargets({
        jaw: { ...JAW, channels: [motion] }, method: "linear", mouth,
        positions, jawWeights: Float64Array.of(0, 0),
        carried: [{ name: motion.channel, indices: [0, 1], positions: [retreat, 0, 0, retreat, 0, 0], normals: null }],
        motions: new Map(), lining: [], followers: NO_FOLLOWERS, shape,
      })[0]!;
      const inner: number = positions[0]! + shiftOf(target, 0)[0]!;
      const outer: number = positions[3]! + shiftOf(target, 1)[0]!;
      assert.ok(inner > front / 1000 && inner < outer && outer < positions[3]!,
        `front ${front}, inner ${inner * 1000}, outer ${outer * 1000} mm`);
    }
  });

  /**
   * @evidence contracts/development/testing.md#behavioral-verification A moving lower vestibule carries its attached mucosa. The same speech shape pulls the outer skin inward by three tissue thicknesses.
   * @evidence contracts/development/testing.md#independent-expectations Measure the two layers against the translated triangle. Neither may reach it, reverse their depth order or lose the donor's compression.
   */
  test("speech cannot pull the chin through the moving lower lining", (): void => {
    const { mouth }: ReturnType<typeof createHumanSkinTubeFace> = createHumanSkinTubeFace();
    const x: number = mouth.vestibule.x / 1000;
    const y: number = (mouth.vestibule.y - mouth.vestibule.down) / 1000;
    const gap: number = HUMAN_MOUTH_PRIOR_MUCOSA / 1000;
    const positions: number[] = [
      x, y - gap, -gap, x, y - gap, gap, x, y + gap, 0,
      x + gap, y, 0, x + 2 * gap, y, 0,
    ];
    for (const travel of [-gap, gap]) {
      const motion: IHumanJawRig.IMotion = {
        ...JAW.channels[0]!, channel: "viseme_E", flexion: 0,
        rotation: [0, 0, 0, 1], residual: [travel, 0, 0], incisorShift: [travel, 0, 0],
      };
      const target: IAutoMovieMeshMorphTarget = prepareHumanJawTargets({
        jaw: { ...JAW, channels: [motion] }, method: "dual-quaternion", mouth,
        positions, indices: [0, 1, 2], jawWeights: Float64Array.of(1, 1, 1, 1, 1),
        carried: [{ name: motion.channel, indices: [3, 4], positions: [-3 * gap, 0, 0, -3 * gap, 0, 0], normals: null }],
        motions: new Map(), lining: [0, 1, 2], followers: NO_FOLLOWERS, shape,
      })[0]!;
      const wall: number = x + shiftOf(target, 0)[0]!;
      const inner: number = positions[9]! + shiftOf(target, 3)[0]!;
      const outer: number = positions[12]! + shiftOf(target, 4)[0]!;
      assert.ok(wall < inner && inner < outer && outer < wall + 2 * gap,
        `lining ${wall}, inner ${inner}, outer ${outer}`);
    }
  });

  test("a viseme reaches its carried shift with the jaw corrective active", (): void => {
    const motion: IHumanJawRig.IMotion = {
      ...JAW.channels[0]!,
      channel: "viseme_aa",
      flexion: 10,
      rotation: turn([0, 0, -1], 10),
    };
    const targets: IAutoMovieMeshMorphTarget[] = prepareHumanJawTargets({
      jaw: { ...JAW, channels: [motion, ...JAW.channels] },
      method: "dual-quaternion",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [
        { name: "jawOpen", indices: [2], positions: [0, -0.004, 0], normals: null },
        { name: motion.channel, indices: [2], positions: [0, -0.001, 0], normals: null },
      ],
      motions: new Map(),
      lining: [],
      followers: NO_FOLLOWERS,
      shape,
    });
    const weights: (number | undefined)[] =
      AutoMovieEngineSkinning.prepareMorphTargetWeights(targets)({
        skeleton: "test",
        root: null,
        joints: [{ bone: "jaw", flexion: 10, abduction: 0, twist: 0 }],
      });
    let shift: number = 0;
    targets.forEach((target: IAutoMovieMeshMorphTarget, i: number): void => {
      const weight: number = weights[i] ?? (target.name === motion.channel ? 1 : 0);
      shift += weight * shiftOf(target, 2)[1]!;
    });
    assert.ok(Math.abs(shift + 0.001) < 1e-12, `carried shift was ${shift} m`);
  });

  test("a fully jaw-weighted vertex reaches MetaHuman's motion, turn and slide, under the joint's turn", (): void => {
    const left = prepareHumanJawTargets({
      jaw: JAW,
      method: "dual-quaternion",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [],
      motions: new Map(),
      lining: [],
      followers: NO_FOLLOWERS,
      shape,
    }).find((t) => t.name === "jawLeft");
    const rest: number[] = POSITIONS.slice(0, 3);
    const d: number[] = shiftOf(left!, 0);
    const skinned: number[] = about(SIDE, [0, 0, 0], [
      rest[0]! + d[0]!,
      rest[1]! + d[1]!,
      rest[2]! + d[2]!,
    ]);
    const wanted: number[] = about(SIDE, JAW.channels[1]!.residual, rest);
    for (let a: number = 0; a < 3; ++a)
      assert.ok(Math.abs(skinned[a]! - wanted[a]!) < 1e-12, `axis ${a}`);
  });

  test("the target's normals come from the posed surface, MetaHuman's motion, carried back by the joint's inverse turn", (): void => {
    // The pose reads the shifts, which the caller clears after the call.
    const normal: number[] = [0.48, 0.6, 0.64];
    const read: number[][][] = [];
    prepareHumanJawTargets({
      jaw: JAW,
      method: "dual-quaternion",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [],
      motions: new Map(),
      lining: [],
      followers: NO_FOLLOWERS,
      shape: (shift, moved, pose) => {
        const posed: number[] = [0, 0, 0];
        const unweighted: number[] = [0, 0, 0];
        const back: number[] = [0, 0, 0];
        pose!.at(0, posed);
        pose!.at(2, unweighted);
        pose!.back(0, apply(matrix(SIDE), normal), back);
        read.push([posed, unweighted, back]);
        return shape(shift, moved);
      },
    });
    // MetaHuman's opening has no residual and moves nothing; jawLeft does.
    assert.equal(read.length, 1);
    const [posed, unweighted, back] = read[0]!;
    const wanted: number[] = about(SIDE, JAW.channels[1]!.residual, POSITIONS.slice(0, 3));
    for (let a: number = 0; a < 3; ++a) {
      assert.ok(Math.abs(posed![a]! - wanted[a]!) < 1e-12, `position axis ${a}`);
      assert.ok(Math.abs(back![a]! - normal[a]!) < 1e-12, `normal axis ${a}`);
    }
    // Without jaw weight, the posed surface is the rest one.
    assert.deepEqual(unweighted, POSITIONS.slice(6, 9));
  });

  test("a vertex without jaw weight keeps the carried target's shift", (): void => {
    const carried: IAutoMovieMeshMorphTarget = {
      name: "jawLeft",
      indices: [2],
      positions: [0.001, -0.002, 0.003],
      normals: null,
    };
    const left = prepareHumanJawTargets({
      jaw: JAW,
      method: "dual-quaternion",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [carried],
      motions: new Map(),
      lining: [],
      followers: NO_FOLLOWERS,
      shape,
    }).find((t) => t.name === "jawLeft");
    assert.deepEqual(
      shiftOf(left!, 2).map((x: number): number => Math.round(x * 1e12) / 1e12),
      [0.001, -0.002, 0.003],
    );
  });

  test("the linear blend at half weight reaches the blend of MetaHuman's motion", (): void => {
    const left = prepareHumanJawTargets({
      jaw: JAW,
      method: "linear",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [],
      motions: new Map(),
      lining: [],
      followers: NO_FOLLOWERS,
      shape,
    }).find((t) => t.name === "jawLeft");
    const rest: number[] = POSITIONS.slice(3, 6);
    const d: number[] = shiftOf(left!, 1);
    const moved: number[] = [0, 1, 2].map((a: number): number => rest[a]! + d[a]!);
    const joint: number[] = about(SIDE, [0, 0, 0], moved);
    const metaHuman: number[] = about(SIDE, JAW.channels[1]!.residual, rest);
    for (let a: number = 0; a < 3; ++a)
      assert.ok(
        Math.abs(0.5 * moved[a]! + 0.5 * joint[a]! - (0.5 * rest[a]! + 0.5 * metaHuman[a]!)) < 1e-12,
        `axis ${a}`,
      );
  });

  test("the opening's target is a corrective driven by the jaw's flexion through the flexion limit", (): void => {
    const carried: IAutoMovieMeshMorphTarget = {
      name: "jawOpen",
      indices: [2],
      positions: [0, -0.004, 0],
      normals: null,
    };
    const [open] = prepareHumanJawTargets({
      jaw: JAW,
      method: "dual-quaternion",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [carried],
      motions: new Map(),
      lining: [],
      followers: NO_FOLLOWERS,
      shape,
    });
    assert.equal(open!.name, "jaw_open_corrective");
    assert.deepEqual(open!.driver, {
      bone: "jaw",
      axis: "flexion",
      curve: {
        points: [
          { source: 0, output: 0 },
          { source: 20, output: 1 },
          { source: 32, output: 32 / 20 },
        ],
      },
    });
    // The turn about the pivot leaves the opening nothing to slide.
    assert.deepEqual(shiftOf(open!, 0), [0, 0, 0]);
  });

  test("the lining bound to the jaw rides its turn, while the skin keeps only what MakeHuman's target moves past its own jaw", (): void => {
    // MakeHuman's jaw turns 15 degrees about a point of its own.
    const q: AutoMovieQuaternionTuple = turn([0, 0, -1], 15);
    const centre: number[] = [0, 1.5, 0];
    const turned: number[] = apply(matrix(q), centre);
    const makeHuman: IHumanRigidMotion = {
      rotation: q,
      translation: [
        centre[0]! - turned[0]!,
        centre[1]! - turned[1]!,
        centre[2]! - turned[2]!,
      ],
    };
    const open = (lining: number[]): IAutoMovieMeshMorphTarget =>
      prepareHumanJawTargets({
        jaw: JAW,
        method: "dual-quaternion",
        positions: POSITIONS,
        jawWeights: WEIGHTS,
        carried: [],
        motions: new Map([["jawOpen", makeHuman]]),
        lining,
        followers: NO_FOLLOWERS,
        shape,
      }).find((t) => t.name === "jaw_open_corrective")!;
    assert.deepEqual(shiftOf(open([0]), 0), [0, 0, 0]);
    // On the skin, MakeHuman's jaw motion with no carried shift is undone.
    assert.ok(Math.hypot(...shiftOf(open([]), 0)) > 1e-3);
  });

  test("the free lining follows its rims' soft tissue, not its own carried shift", (): void => {
    const carried: IAutoMovieMeshMorphTarget = {
      name: "jawLeft",
      indices: [1, 2],
      positions: [0.009, 0, 0, 0.002, 0, 0],
      normals: null,
    };
    // Vertex 1, half on the jaw, follows rim vertex 2 by half its shift.
    const followers: IHumanFaceUnitsFollowers = {
      vertices: Int32Array.of(1),
      starts: Int32Array.of(0, 1),
      leaders: Int32Array.of(2),
      weights: Float64Array.of(0.5),
    };
    const left = prepareHumanJawTargets({
      jaw: JAW,
      method: "linear",
      positions: POSITIONS,
      jawWeights: WEIGHTS,
      carried: [carried],
      motions: new Map(),
      lining: [1],
      followers,
      shape,
    }).find((t) => t.name === "jawLeft");
    const rest: number[] = POSITIONS.slice(3, 6);
    const d: number[] = shiftOf(left!, 1);
    const moved: number[] = [0, 1, 2].map((a: number): number => rest[a]! + d[a]!);
    const joint: number[] = about(SIDE, [0, 0, 0], moved);
    const metaHuman: number[] = about(SIDE, JAW.channels[1]!.residual, rest);
    const soft: number[] = [0.001, 0, 0];
    for (let a: number = 0; a < 3; ++a)
      assert.ok(
        Math.abs(
          0.5 * moved[a]! +
            0.5 * joint[a]! -
            (0.5 * rest[a]! + 0.5 * metaHuman[a]! + soft[a]!),
        ) < 1e-12,
        `axis ${a}`,
      );
  });
});
