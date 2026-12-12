import { vclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieAffordance,
  IAutoMovieBodyMeasure,
  IAutoMovieBone,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IAutoMovieArchetypeRecord } from "../../core/IAutoMovieArchetypeRecord";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";
import { requireTestArmour } from "../test/archetypes/requireTestArmour";
import { ARMOUR_MEASURE_FIELDS } from "./ARMOUR_MEASURE_FIELDS";
import type { AssembleCostumeArmourModel } from "./AssembleCostumeArmourModel";
import { COSTUME_ARMOUR_PIECES } from "./COSTUME_ARMOUR_PIECES";
import { COSTUME_ARMOUR_SLOTS } from "./COSTUME_ARMOUR_SLOTS";
import type { IAssembleCostumeArmourParams } from "./IAssembleCostumeArmourParams";
import type { IAssembleCostumeArmourPiece } from "./IAssembleCostumeArmourPiece";
import type { IAssembleCostumeArmourWearer } from "./IAssembleCostumeArmourWearer";
import { assembleCostumeArmour } from "./assembleCostumeArmour";
import { createCostumeCuirassArchetype } from "./createCostumeCuirassArchetype";
import { createCostumeHelmetArchetype } from "./createCostumeHelmetArchetype";

const MEASURE: IAutoMovieBodyMeasure = {
  stature: 1.75,
  mass: 75,
  hipHeight: 0.92,
  hipHalfWidth: 0.09,
  waistHeight: 1.05,
  chestHeight: 1.3,
  neckHeight: 1.5,
  headHeight: 1.55,
  eyeHeight: 1.63,
  headRadius: 0.1,
  shoulderHeight: 1.45,
  shoulderHalfWidth: 0.2,
  upperArm: 0.3,
  forearm: 0.27,
  hand: 0.19,
  thigh: 0.45,
  shank: 0.42,
  ankleHeight: 0.08,
  footLength: 0.26,
  heel: 0.05,
  footBreadth: 0.1,
  handBreadth: 0.085,
  chestDepth: 0.24,
  chestBreadth: 0.34,
  upperArmRadius: 0.05,
  forearmRadius: 0.04,
  thighRadius: 0.08,
  shankRadius: 0.05,
};

const TILT: IAutoMovieQuaternion = AutoMovieEngineQuaternion.normalize({
  x: 0.15,
  y: 0.1,
  z: 0,
  w: 1,
});

function record(
  bone: AutoMovieHumanoidBone,
  parent: AutoMovieHumanoidBone | null,
  rotation: IAutoMovieQuaternion,
): IAutoMovieBone {
  return {
    bone,
    parent,
    rest: {
      translation: { x: 0, y: 0.1, z: 0 },
      rotation,
      scale: { x: 1, y: 1, z: 1 },
    },
    constraint: null,
  };
}

const IDENTITY: IAutoMovieQuaternion = { x: 0, y: 0, z: 0, w: 1 };

function wearer(): IAssembleCostumeArmourWearer {
  const rest: (IAutoMovieVector3 | undefined)[] = [];
  const bones: (IAutoMovieBone | undefined)[] = [];
  rest[AutoMovieEngineBoneIndex.head] = { x: 0, y: 1.55, z: 0.01 };
  rest[AutoMovieEngineBoneIndex.chest] = { x: 0.01, y: 1.3, z: 0.02 };
  for (const [bone, at] of HAND) rest[AutoMovieEngineBoneIndex[bone]] = at;
  bones[AutoMovieEngineBoneIndex.hips] = record("hips", null, IDENTITY);
  bones[AutoMovieEngineBoneIndex.spine] = record("spine", "hips", TILT);
  bones[AutoMovieEngineBoneIndex.chest] = record("chest", "spine", IDENTITY);
  bones[AutoMovieEngineBoneIndex.neck] = record("neck", "chest", TILT);
  bones[AutoMovieEngineBoneIndex.head] = record("head", "neck", IDENTITY);
  bones[AutoMovieEngineBoneIndex.leftHand] = record("leftHand", "chest", IDENTITY);
  bones[AutoMovieEngineBoneIndex.leftMiddleProximal] = record("leftMiddleProximal", "leftHand", TILT);
  bones[AutoMovieEngineBoneIndex.leftThumbProximal] = record("leftThumbProximal", "leftHand", TILT);
  return { rest, bones, measure: MEASURE };
}

/** The left hand's rest joints: the wrist, the middle finger's and the thumb's knuckles. */
const HAND: readonly (readonly [AutoMovieHumanoidBone, IAutoMovieVector3])[] = [
  ["leftHand", { x: 0.72, y: 1.45, z: 0 }],
  ["leftMiddleProximal", { x: 0.82, y: 1.45, z: 0 }],
  ["leftThumbProximal", { x: 0.76, y: 1.44, z: 0.03 }],
];

/** Where a worn piece's `wear` socket lands at rest, and its `+Y` there. */
function socketOf(
  piece: IAssembleCostumeArmourPiece,
  joint: IAutoMovieVector3,
  slot: IAutoMovieQuaternion,
): { at: IAutoMovieVector3; up: IAutoMovieVector3 } {
  const wear: IAutoMovieAffordance = piece.model.affordance("wear");
  return {
    at: AutoMovieEngineVector3.add(
      joint,
      AutoMovieEngineQuaternion.rotateVector(
        slot,
        AutoMovieEngineVector3.add(
          piece.worn.offset.position,
          AutoMovieEngineQuaternion.rotateVector(piece.worn.offset.rotation, wear.frame.translation),
        ),
      ),
    ),
    up: AutoMovieEngineQuaternion.rotateVector(
      AutoMovieEngineQuaternion.multiply(
        AutoMovieEngineQuaternion.multiply(slot, piece.worn.offset.rotation),
        wear.frame.rotation,
      ),
      { x: 0, y: 1, z: 0 },
    ),
  };
}

function refusedAxis(params: IAssembleCostumeArmourParams): string | null {
  const result = assembleCostumeArmour(params);
  return result.success ? null : result.errors[0]?.axis ?? null;
}

describe("assembleCostumeArmour", (): void => {
  const helmet = requireArchetypeFixture(createCostumeHelmetArchetype({ kind: "openHelmet", id: "helmet", measure: MEASURE }));
  const cuirass = requireArchetypeFixture(createCostumeCuirassArchetype({ id: "cuirass", measure: MEASURE }));

  test("binds each piece so its wear socket rides onto the covered segment's centre", (): void => {
    const pieces: readonly IAssembleCostumeArmourPiece[] = requireArchetypeFixture(assembleCostumeArmour({
      subject: "knight",
      body: wearer(),
      pieces: { head: helmet, chest: cuirass },
    }));
    // A fitted cuirass's shell spans the wearer's waist to shoulders.
    const centres: Readonly<Record<string, IAutoMovieVector3>> = {
      head: { x: 0, y: (1.55 + 1.75) / 2, z: 0.01 },
      chest: { x: 0.01, y: (1.45 + 1.05) / 2, z: 0.02 },
    };
    // The slot bones' world rest rotations, chained from the root.
    const slots: Readonly<Record<string, IAutoMovieQuaternion>> = {
      head: AutoMovieEngineQuaternion.multiply(TILT, TILT),
      chest: TILT,
    };
    const joints: Readonly<Record<string, IAutoMovieVector3>> = {
      head: { x: 0, y: 1.55, z: 0.01 },
      chest: { x: 0.01, y: 1.3, z: 0.02 },
    };
    assert.equal(pieces.length, 2);
    for (const piece of pieces) {
      const bone: string = piece.worn.bone;
      assert.equal(piece.worn.subject, "knight");
      const slot: IAutoMovieQuaternion | undefined = slots[bone];
      const joint: IAutoMovieVector3 | undefined = joints[bone];
      const centre: IAutoMovieVector3 | undefined = centres[bone];
      assert.ok(slot !== undefined && joint !== undefined && centre !== undefined);
      const wear: IAutoMovieAffordance = piece.model.affordance("wear");
      const rotation: IAutoMovieQuaternion = AutoMovieEngineQuaternion.multiply(
        slot,
        piece.worn.offset.rotation,
      );
      const socket: IAutoMovieVector3 = AutoMovieEngineVector3.add(
        joint,
        AutoMovieEngineQuaternion.rotateVector(
          slot,
          AutoMovieEngineVector3.add(
            piece.worn.offset.position,
            AutoMovieEngineQuaternion.rotateVector(
              piece.worn.offset.rotation,
              wear.frame.translation,
            ),
          ),
        ),
      );
      assert.ok(vclose(socket, centre), bone);
      const up: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
        AutoMovieEngineQuaternion.multiply(rotation, wear.frame.rotation),
        { x: 0, y: 1, z: 0 },
      );
      assert.ok(vclose(up, { x: 0, y: 1, z: 0 }), `${bone} stands upright`);
    }
  });

  test("refuses a nameless subject, no pieces, a misplaced piece and a reused id", (): void => {
    const body: IAssembleCostumeArmourWearer = wearer();
    assert.equal(
      refusedAxis({ subject: "  ", body, pieces: { head: helmet } }),
      "subject",
    );
    assert.equal(refusedAxis({ subject: "knight", body, pieces: {} }), "pieces");
    assert.equal(
      refusedAxis({ subject: "knight", body, pieces: { head: cuirass } }),
      "slot",
    );
    assert.equal(
      refusedAxis({ subject: "helmet", body, pieces: { head: helmet } }),
      "id",
    );
    const duplicate = requireArchetypeFixture(createCostumeCuirassArchetype({ id: "helmet", measure: MEASURE }));
    assert.equal(
      refusedAxis({
        subject: "knight",
        body,
        pieces: {
          head: helmet,
          chest: duplicate,
        },
      }),
      "id",
    );
  });

  test("wears a gauntlet's cuff and back of the hand on the hand and its fingers and thumb on their own bones, all onto the hand's centre", (): void => {
    const gauntlet: AssembleCostumeArmourModel = requireTestArmour({
      kind: "gauntlet",
      id: "gauntlet",
      measure: MEASURE,
    });
    const record: IAutoMovieArchetypeRecord | undefined = gauntlet.record;
    assert.ok(record?.kind === "armour");
    const pieces: readonly IAssembleCostumeArmourPiece[] = requireArchetypeFixture(assembleCostumeArmour({
      subject: "knight",
      body: wearer(),
      pieces: { leftHand: gauntlet },
    }));
    assert.deepEqual(
      pieces.map((piece: IAssembleCostumeArmourPiece) => [piece.worn.bone, piece.model]),
      [
        ["leftHand", record.segments[0]!.model],
        ["leftMiddleProximal", record.segments[1]!.model],
        ["leftThumbProximal", record.segments[2]!.model],
      ],
    );
    // The bones' world rest rotations, chained from the root.
    const slots: Readonly<Record<string, IAutoMovieQuaternion>> = {
      leftHand: TILT,
      leftMiddleProximal: AutoMovieEngineQuaternion.multiply(TILT, TILT),
      leftThumbProximal: AutoMovieEngineQuaternion.multiply(TILT, TILT),
    };
    const joints: ReadonlyMap<AutoMovieHumanoidBone, IAutoMovieVector3> = new Map(HAND);
    for (const piece of pieces) {
      const { at, up } = socketOf(piece, joints.get(piece.worn.bone)!, slots[piece.worn.bone]!);
      // Half the hand from the wrist toward the middle finger, +Y toward the wrist.
      assert.ok(vclose(at, { x: 0.72 + 0.19 / 2, y: 1.45, z: 0 }), piece.worn.bone);
      assert.ok(vclose(up, { x: -1, y: 0, z: 0 }), piece.worn.bone);
    }
  });

  test("refuses in every slot a catalogue-sized piece and one fitted to another value of any measurement its kind reads", (): void => {
    const body: IAssembleCostumeArmourWearer = wearer();
    for (const slot of COSTUME_ARMOUR_SLOTS)
      for (const kind of COSTUME_ARMOUR_PIECES[slot]) {
        const catalogue: AssembleCostumeArmourModel = requireTestArmour({
          kind,
          id: `${slot}-${kind}`,
        });
        assert.equal(
          refusedAxis({ subject: "knight", body, pieces: { [slot]: catalogue } }),
          "measure",
          `${slot} ${kind} catalogue-sized`,
        );
        for (const field of ARMOUR_MEASURE_FIELDS[kind]) {
          const other: IAutoMovieBodyMeasure = { ...MEASURE, [field]: MEASURE[field] * 1.05 };
          assert.equal(
            refusedAxis({
              subject: "knight",
              body,
              pieces: {
                [slot]: requireTestArmour({
                  kind,
                  id: `${slot}-${kind}`,
                  measure: other,
                }),
              },
            }),
            `measure.${field}`,
            `${slot} ${kind} fitted to another ${field}`,
          );
        }
      }
  });

  test("returns a fitted helmet while reporting a refusal of an independent chest piece", (): void => {
    const result = assembleCostumeArmour({
      subject: "knight",
      body: wearer(),
      pieces: { head: helmet, chest: helmet },
    });
    assert.ok(!result.success);
    assert.deepEqual(result.errors.map((error) => error.path), ["$input.slot"]);
    assert.deepEqual(result.value?.map((piece) => piece.model), [helmet]);
  });
});
