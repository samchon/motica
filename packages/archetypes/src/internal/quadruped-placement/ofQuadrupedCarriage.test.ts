import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { ofQuadrupedCarriage } from "./ofQuadrupedCarriage";
import { admitQuadrupedCarriage } from "./admitQuadrupedCarriage";

const BONES: readonly string[] = [
  "trunk",
  "hindquarters",
  "neck",
  "head",
  "tail",
  "tailMiddle",
  "tailTip",
  "leftForeScapula",
  "rightForeScapula",
  ...["left", "right"].flatMap((side) => [
    `${side}ForeHumerus`,
    `${side}ForeRadius`,
    `${side}ForeCannon`,
    `${side}ForePastern`,
    `${side}HindFemur`,
    `${side}HindTibia`,
    `${side}HindCannon`,
    `${side}HindPastern`,
  ]),
];

function animal(parts: readonly string[], contacts: readonly string[] = []) {
  return {
    parts: parts.map((id) => ({ id })),
    affordances: contacts.map((id) => ({ id })),
  };
}

function refusal(message: string): (error: unknown) => boolean {
  return (error: unknown): boolean => error instanceof RangeError && error.message === message;
}

describe("ofQuadrupedCarriage", (): void => {
  test("reports independent carrier coordinates without emitting a partial layout", (): void => {
    const result = admitQuadrupedCarriage(
      animal([...BONES, "saddle", "saddle"], ["reins", "reins"]),
      { nodding: ["saddle", "saddle"], headed: ["bridle"] },
    );
    assert.ok(!result.success);
    assert.equal(result.value, null);
    assert.deepEqual(result.errors.map(({ path, value }) => [path, value]), [
      ["$input.animal.record.species.nodding[1]", "saddle"],
      ["$input.animal.record.species.headed[0]", "bridle"],
      [`$input.animal.parts[${BONES.length + 1}].id`, "saddle"],
      ["$input.animal.affordances[1].id", "reins"],
    ]);
  });
  test("leaves bones self-carried, nods the named tack with the neck and keeps the rest on the trunk", (): void => {
    const carriage = ofQuadrupedCarriage(animal(["bridle", ...BONES, "saddle", "leftNostril"]), {
      nodding: ["bridle", "leftNostril", "breastplate"],
    });
    assert.equal(carriage.parts.length, BONES.length + 3);
    assert.equal(carriage.parts[0], "neck");
    for (let i = 1; i <= BONES.length; i++) assert.equal(carriage.parts[i], undefined);
    assert.equal(carriage.parts[BONES.length + 1], "trunk");
    assert.equal(carriage.parts[BONES.length + 2], "neck");
  });

  test("rides headed tack on the head and the other nodding tack on the neck", (): void => {
    const carriage = ofQuadrupedCarriage(animal([...BONES, "leftNostril", "collar", "saddle"]), {
      nodding: ["neck", "head", "leftNostril", "collar"],
      headed: ["leftNostril"],
    });
    assert.deepEqual(carriage.parts.slice(BONES.length), ["head", "neck", "trunk"]);
  });

  test("gives a part-skinned coat no carrier, so no ride moves it over its joint parts", (): void => {
    const skin = {
      id: "skin",
      geometry: {
        type: "mesh" as const,
        mesh: {
          positions: [0, 0, 0],
          normals: null,
          uvs: null,
          indices: null,
          skin: null,
          partSkin: { joints: ["trunk"], binds: [], boneIndices: [0, 0, 0, 0], weights: [1, 0, 0, 0] },
        },
      },
    };
    const carriage = ofQuadrupedCarriage(
      { parts: [...animal(BONES).parts, skin, { id: "saddle" }], affordances: [] },
      { nodding: [] },
    );
    assert.deepEqual(carriage.parts.slice(BONES.length), [undefined, "trunk"]);
  });

  test("leaves the jaw, the lip and the ears self-carried where the animal lays them, and needs none of them", (): void => {
    const carriage = ofQuadrupedCarriage(animal([...BONES, "jaw", "leftEar", "saddle"]), { nodding: [] });
    assert.deepEqual(carriage.parts.slice(BONES.length), [undefined, undefined, "trunk"]);
    assert.throws(
      () => ofQuadrupedCarriage(animal([...BONES, "leftEar"]), { nodding: ["leftEar"] }),
      refusal("Self-carried quadruped bone leftEar cannot be a neck accessory"),
    );
  });

  test("rides quartered tack on the hindquarters", (): void => {
    const carriage = ofQuadrupedCarriage(animal([...BONES, "crupper", "breeching-1", "saddle"]), {
      nodding: [],
      quartered: ["crupper", "breeching-1", "hip-left"],
    });
    assert.deepEqual(carriage.parts.slice(BONES.length), ["hindquarters", "hindquarters", "trunk"]);
  });

  test("refuses a quartered selector that is a bone or nodding, or a repeated one", (): void => {
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: [], quartered: ["tail"] }),
      refusal("Quartered quadruped part tail is a bone or nodding"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: ["crupper"], quartered: ["crupper"] }),
      refusal("Quartered quadruped part crupper is a bone or nodding"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: [], quartered: ["crupper", "crupper"] }),
      refusal("Duplicate quadruped quartered selector crupper"),
    );
  });

  test("refuses a headed selector the nod does not carry, or a repeated one", (): void => {
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: ["collar"], headed: ["leftNostril"] }),
      refusal("Headed quadruped part leftNostril is not nodding"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: ["leftNostril"], headed: ["leftNostril", "leftNostril"] }),
      refusal("Duplicate quadruped headed selector leftNostril"),
    );
  });

  test("nods the named contacts with the neck and keeps every other contact on the trunk", (): void => {
    const nodded = ofQuadrupedCarriage(animal(BONES, ["reins", "bit", "girth"]), {
      nodding: [],
      noddingContacts: ["bit"],
    });
    assert.deepEqual(nodded.contacts, ["trunk", "neck", "trunk"]);
    const plain = ofQuadrupedCarriage(animal(BONES, ["reins", "bit"]), { nodding: [] });
    assert.deepEqual(plain.contacts, ["trunk", "trunk"]);
  });

  test("rides the headed contacts on the head, the other nodding contacts on the neck", (): void => {
    const roped = ofQuadrupedCarriage(animal(BONES, ["lead", "horns", "hind", "head"]), {
      nodding: [],
      noddingContacts: ["lead", "horns", "head"],
      headedContacts: ["horns", "head"],
    });
    assert.deepEqual(roped.contacts, ["neck", "head", "trunk", "head"]);
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: [], noddingContacts: ["lead"], headedContacts: ["horns"] }),
      refusal("Headed quadruped contact horns is not a nodding contact"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: [], noddingContacts: ["horns"], headedContacts: ["horns", "horns"] }),
      refusal("Duplicate quadruped headedContacts selector horns"),
    );
  });

  test("lets the neck and head be named as nodding, but no other bone", (): void => {
    ofQuadrupedCarriage(animal(BONES), { nodding: ["neck", "head"] });
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: ["tail"] }),
      refusal("Self-carried quadruped bone tail cannot be a neck accessory"),
    );
  });

  test("refuses an animal that lacks a bone", (): void => {
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES.filter((bone) => bone !== "rightHindCannon")), { nodding: [] }),
      refusal("Quadruped carriage is missing actual bone rightHindCannon"),
    );
  });

  test("refuses a repeated part, contact or selector", (): void => {
    assert.throws(
      () => ofQuadrupedCarriage(animal([...BONES, "saddle", "saddle"]), { nodding: [] }),
      refusal("Duplicate quadruped part identity saddle"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES, ["reins", "reins"]), { nodding: [] }),
      refusal("Duplicate quadruped contact identity reins"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: ["bridle", "bridle"] }),
      refusal("Duplicate quadruped nodding selector bridle"),
    );
    assert.throws(
      () => ofQuadrupedCarriage(animal(BONES), { nodding: [], noddingContacts: ["bit", "bit"] }),
      refusal("Duplicate quadruped noddingContacts selector bit"),
    );
  });
});
