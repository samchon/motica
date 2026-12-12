import assert from "node:assert/strict";
import { describe, it } from "vitest";
import type {
  IAutoMovieHumanBonePlacement,
  IAutoMovieHumanSkeleton,
  IAutoMovieRigidTransform,
} from "@automovie/interface";
import { AutoMovieRenderHumanPolygon } from "../index";
import { Group } from "three";

import { createHumanPolygonFixture } from "../internal/test/human/createHumanPolygonFixture";

describe("AutoMovieRenderHumanPolygon playback", (): void => {
  it("refreshes the staged subtree once per draw, even when a pose read reenters", (): void => {
    const opening: ReturnType<typeof createHumanPolygonFixture> =
      createHumanPolygonFixture();
    const parent: Group = new Group();
    parent.quaternion.set(0, 1, 0, 0);
    let reenter: boolean = true;
    const prepared: ReturnType<typeof AutoMovieRenderHumanPolygon.buildShotActor> =
      AutoMovieRenderHumanPolygon.buildShotActor({
        shot: { id: "shot" },
        subject: "actor",
        opening,
        poseAt: (
          seconds: number,
        ): Pick<IAutoMovieHumanSkeleton.IOutput, "posed"> => {
          if (seconds === 1 && reenter) {
            reenter = false;
            assert(actor.drawLayer({ shot: "shot", sourceFrame: 48, weight: 1 }).success);
          }
          return { posed: translatedPose(opening.posed, seconds) };
        },
        actorFrameAt: (seconds: number): IAutoMovieRigidTransform => ({
          position: { x: 4 * seconds, y: 2, z: 0 },
          rotation: { x: 0, y: 1, z: 0, w: 0 },
        }),
        frameRate: { numerator: 24, denominator: 1 },
      });
    assert(prepared.success);
    const actor: AutoMovieRenderHumanPolygon.IShotActor = prepared.value;
    const { drawing }: AutoMovieRenderHumanPolygon.IShotActor = actor;
    const diagnostic: WorldMatrixWitness = new WorldMatrixWitness();
    drawing.bindings.get("head")![1]!.add(diagnostic);
    parent.add(drawing.object);
    try {
      parent.position.set(9, 8, 7);
      assert.equal(drawing.sections.visible, false);
      assert(actor.drawLayer({ shot: "shot", sourceFrame: 24, weight: 1 }).success);
      drawing.sections.visible = true;
      // A half turn subtracts the local X offset from the staged X.
      assert.equal(diagnostic.matrixWorld.elements[12], 3);
      assert.equal(diagnostic.matrixWorld.elements[13], 3.6);
      assert.equal(diagnostic.matrixWorld.elements[14], 0);
      parent.position.set(-6, -5, -4);
      assert(actor.drawLayer({ shot: "shot", sourceFrame: 0, weight: 1 }).success);
      assert.equal(diagnostic.matrixWorld.elements[12], 0);
      assert.equal(diagnostic.matrixWorld.elements[13], 3.6);
      assert.equal(diagnostic.matrixWorld.elements[14], 0);
      assert.equal(diagnostic.updates, 3);
    } finally {
      drawing.dispose();
    }
  });

  it("validates ordered placements and resolves shuffled placements by name", (): void => {
    const opening: ReturnType<typeof createHumanPolygonFixture> =
      createHumanPolygonFixture();
    const drawing: AutoMovieRenderHumanPolygon.IDrawing =
      AutoMovieRenderHumanPolygon.build(opening);
    try {
      const ordered: IAutoMovieHumanBonePlacement[] = translatedPose(
        opening.posed,
        2,
      );
      drawing.setPose({ posed: ordered });
      assert.equal(drawing.head.object.matrixWorld.elements[12], 2);

      const shuffled: IAutoMovieHumanBonePlacement[] = translatedPose(
        opening.posed,
        3,
      ).reverse();
      drawing.head.object.matrixAutoUpdate = false;
      drawing.setPose({ posed: shuffled });
      assert.equal(drawing.head.object.matrixWorld.elements[12], 3);

      const extra: IAutoMovieHumanBonePlacement = {
        bone: "extra",
        position: { x: 0, y: 0, z: 0 },
        rotation: { x: 0, y: 0, z: 0, w: 1 },
      };
      drawing.setPose({ posed: [extra, ...shuffled] });
      assert.equal(drawing.head.object.matrixWorld.elements[12], 3);

      ordered[0] = { ...ordered[0]!, rotation: { x: 0, y: 0, z: 0, w: 2 } };
      assert.throws(
        (): void => drawing.setPose({ posed: ordered }),
        /Invalid or duplicate polygon placement: hips/u,
      );
      assert.throws(
        (): void => drawing.setPose({ posed: [extra, ...shuffled, extra] }),
        /Invalid or duplicate polygon placement: extra/u,
      );
      assert.throws(
        (): void => drawing.setPose({ posed: [extra, ...shuffled.slice(0, -1)] }),
        /Missing polygon placement: hips/u,
      );
      assert.equal(drawing.head.object.matrixWorld.elements[12], 3);
    } finally {
      drawing.dispose();
    }
  });
});

/** Count propagation to an attached node without asking Three to update it. */
class WorldMatrixWitness extends Group {
  public updates: number = 0;

  public override updateWorldMatrix(
    updateParents: boolean,
    updateChildren: boolean,
    force?: boolean,
  ): void {
    ++this.updates;
    super.updateWorldMatrix(updateParents, updateChildren, force);
  }
}

/** Translate every placement along the fixture's X axis. */
function translatedPose(
  posed: readonly IAutoMovieHumanBonePlacement[],
  offset: number,
): IAutoMovieHumanBonePlacement[] {
  return posed.map(
    (placement: IAutoMovieHumanBonePlacement): IAutoMovieHumanBonePlacement => ({
      ...placement,
      position: { ...placement.position, x: placement.position.x + offset },
    }),
  );
}
