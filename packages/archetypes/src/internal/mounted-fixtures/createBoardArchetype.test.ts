import { nclose } from "@automovie/config";
import assert from "node:assert/strict";
import { describe, test } from "vitest";
import { archetypeExtent } from "../test/archetypes/archetypeExtent";
import { archetypeModelSweep } from "../test/archetypes/archetypeModelSweep";
import { assertArchetypeSurface } from "../test/archetypes/assertArchetypeSurface";
import { AutoMovieArchetypeBoard } from "../../architecture/AutoMovieArchetypeBoard";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import { createBoardArchetype } from "./createBoardArchetype";
import { requireArchetypeFixture } from "../seeded-parameters/requireArchetypeFixture";

// A millimetre, the tolerance of #3368 for a placed contact.
const MM: number = 1e-3;
const INCH: number = AutoMovieArchetypeUnits.INCH;

describe("createBoardArchetype", (): void => {
  test("lays every kind and size's upright face on the board's outer face", (): void => {
    const boards: AutoMovieArchetypeBoard.IParams[] = [...sized("whiteboard"), ...sized("blackboard"), ...sized("noticeBoard")];
    assert.equal(new Set(boards.map((board): string => board.kind)).size, AutoMovieArchetypeBoard.KINDS.length);
    for (const params of boards)
      for (const seed of [1, 2, 3]) assertArchetypeSurface(requireArchetypeFixture(createBoardArchetype(params, seed)), "face", "upright");
  });

  test("draws every maker's standard size, height and width together", (): void => {
    const makers: readonly (readonly [AutoMovieArchetypeBoard.Kind, string, readonly (readonly [number, number])[]])[] = [
      [
        "whiteboard",
        "Ghent M1",
        [
          [24, 36 + 7 / 16],
          [36 + 7 / 16, 48 + 15 / 32],
          [36 + 7 / 16, 60 + 15 / 32],
          [48 + 15 / 32, 48 + 15 / 32],
          [48 + 15 / 32, 60 + 15 / 32],
          [48 + 15 / 32, 72 + 1 / 2],
          [48 + 15 / 32, 87 + 29 / 32],
          [48 + 15 / 32, 96 + 17 / 32],
          [48 + 15 / 32, 120 + 19 / 32],
          [48 + 15 / 32, 144 + 19 / 32],
          [48 + 15 / 32, 192 + 19 / 32],
        ],
      ],
      [
        "blackboard",
        "Claridge Series 8",
        [
          [24, 36],
          [24, 48],
          [36, 48],
          [48, 48],
          [48, 60],
          [48, 72],
          [48, 96],
          [48, 120],
          [48, 144],
          [48, 168],
          [48, 192],
        ],
      ],
      [
        "noticeBoard",
        "Ghent 059",
        [
          [36, 60],
          [48, 48],
          [48, 60],
          [48, 72],
          [48, 96],
        ],
      ],
    ];
    assert.deepEqual(
      archetypeModelSweep(
        makers.map(([kind, source, sizes]) => ({
          name: `${kind} size`,
          measure: (seed: number): readonly number[] => {
            const board = requireArchetypeFixture(createBoardArchetype({ kind }, seed));
            return [archetypeExtent(board, "y", ["board"]).size, archetypeExtent(board, "x", ["board"]).size];
          },
          models: sizes.map(([height, width]): number[] => [height * INCH, width * INCH]),
          source,
        })),
      ),
      [],
    );
  });

  test("hangs a whiteboard's base at 915 mm with its tray 3 1/8 in out, and the others on the floor line", (): void => {
    const white = requireArchetypeFixture(createBoardArchetype({ kind: "whiteboard" }, 3));
    near(archetypeExtent(white, "y", ["board"]).low, 0.915);
    near(white.affordance("tray").frame.translation.z, (3 + 1 / 8) * INCH);
    near(archetypeExtent(requireArchetypeFixture(createBoardArchetype({ kind: "blackboard" }, 3)), "y", ["board"]).low, 0);
    const notice = requireArchetypeFixture(createBoardArchetype({ kind: "noticeBoard" }, 3));
    assert.ok(notice.affordances.every((affordance): boolean => affordance.id !== "tray"));
  });
});

function near(got: number, wanted: number): void {
  assert.ok(nclose(got, wanted, MM), `${got}, ${wanted} expected`);
}

/**
 * Every standard size of one kind, as that kind's parameters.
 */
function sized<K extends AutoMovieArchetypeBoard.Kind>(kind: K): AutoMovieArchetypeBoard.IKindParams<K>[] {
  const table: Readonly<Partial<Record<AutoMovieArchetypeBoard.IKindSizes[K], unknown>>> = AutoMovieArchetypeBoard.SIZES[kind];
  return Object.keys(table)
    .filter((key: string): key is AutoMovieArchetypeBoard.IKindSizes[K] => Object.hasOwn(table, key))
    .map((size: AutoMovieArchetypeBoard.IKindSizes[K]): AutoMovieArchetypeBoard.IKindParams<K> => ({ kind, size }));
}
