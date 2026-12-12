import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieCaptureCell,
  IAutoMovieCaptureSubject,
  IAutoMovieInspectionDrawable,
  IAutoMovieMixFilmSound,
  IAutoMovieModel,
  IAutoMovieTransform,
} from "@automovie/interface";
import * as THREE from "three";

import {
  AutoMovieRenderCapture,
  AutoMovieRenderInspection,
  AutoMovieRenderInspectionPalette,
  AutoMovieRenderSceneLayout,
  AutoMovieRenderThreeKind,
  type IAutoMovieRenderDrawScene,
  type IAutoMovieRenderInspectionHandle,
  type IAutoMovieRenderModelObject,
} from "../../index";
import { InspectionScene } from "../test/render/InspectionScene";
import { createModel } from "../test/engine/createModel";
import { primitivePart } from "../test/engine/primitivePart";
import { singleMaterial } from "../test/render/singleMaterial";
import { describeDrawScene } from "./describeDrawScene";
import { requireVideoValue } from "../test/requireVideoValue";
import { captureRefusalReason } from "../test/captureRefusalReason";

/**
 * Capture can request declared kinds that appear after an empty opening,
 * without changing the subject's time or fabricating initial geometry.
 *
 * Scenarios:
 *
 * 1. An empty first state declares joint and contact kinds; metadata admits them
 *    while preserving the existing measured kinds and avoiding seek.
 * 2. A kind supplied at zero remains available with no declaration, and a
 *    duplicate declared/supplied kind is listed once.
 * 3. Actual later marks retain their own time and position; declaring a kind does
 *    not manufacture a mark at zero.
 * 4. An authored route kind is accepted by the capture planner when the subject
 *    provides the source. Neither description nor planning samples the source.
 * 5. A request that sets a grid and asks `marks=grid` is planned on a subject that
 *    supplies no grid, since the instrument measures the grid kinds.
 *
 */
test("admits kinds declared before they appear without seeking or inventing marks", (): void => {
  const reads: number[] = [];
  let seeks: number = 0;
  const scene: IAutoMovieRenderDrawScene = {
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(),
    durationSeconds: 3,
    fps: 30,
    width: 1280,
    height: 720,
    markKinds: ["joint", "contact", "joint"],
    marks: (seconds) => {
      reads.push(seconds);
      return seconds < 2
        ? []
        : [
            {
              path: "actor/knee",
              kind: "joint",
              label: "joint",
              color: 0xff7eb6,
              shape: { type: "points", points: [1, 2, 3] },
              flagged: false,
              anchor: null,
            },
          ];
    },
    seek: async () => {
      seeks++;
    },
    dispose: () => {},
  };
  const late: ReturnType<typeof describeDrawScene> = describeDrawScene(
    "late",
    scene,
  );
  assert.equal(late.marks.filter((kind) => kind === "joint").length, 1);
  assert.ok(late.marks.includes("contact") && late.marks.includes("edge"));
  assert.equal(seeks, 0);
  assert.deepEqual(reads, [0]);
  assert.deepEqual(scene.marks!(0), []);
  assert.equal(scene.marks!(2)[0]?.kind, "joint");
  const initial: IAutoMovieRenderDrawScene = {
    ...scene,
    marks: () => [
      {
        path: "curve",
        kind: "curve",
        label: "curve",
        color: 0x00ff00,
        shape: { type: "points", points: [0, 0, 0] },
        flagged: false,
        anchor: null,
      },
    ],
  };
  delete initial.markKinds;
  const undeclared = describeDrawScene("undeclared", initial);
  assert.ok(undeclared.marks.includes("curve"));
  const mixed: ReturnType<typeof describeDrawScene> = describeDrawScene(
    "mixed",
    {
      ...initial,
      markKinds: ["curve", "joint"],
    },
  );
  assert.equal(mixed.marks.filter((kind) => kind === "curve").length, 1);
  assert.ok(mixed.marks.includes("joint"));

  let sourceReads: number = 0;
  const authored = describeDrawScene("authored", {
    ...initial,
    inspectMotionTrail: {
      read: () => {
        ++sourceReads;
        return undefined;
      },
    },
  });
  assert.deepEqual(
    authored.marks.filter((kind) => kind !== "trail/route"),
    undeclared.marks,
  );
  assert.equal(
    authored.marks.filter((kind) => kind === "trail/route").length,
    1,
  );
  const request = AutoMovieRenderCapture.parsePlanRequest(
    new URLSearchParams("at=1&trail=actor&marks=trail/route"),
  );
  assert.equal(
    requireVideoValue(AutoMovieRenderCapture.plan({ request, subject: authored, cuts: [] })).cells
      .length,
    1,
  );
  assert.match(
    captureRefusalReason(AutoMovieRenderCapture.plan({ request, subject: undeclared, cuts: [] })),
    /Mark pattern "trail\/route"/u,
  );
  assert.deepEqual([seeks, sourceReads], [0, 0]);

  // A grid capture is planned on any subject: the instrument measures its kinds.
  assert.equal(
    requireVideoValue(AutoMovieRenderCapture.plan({
      request: AutoMovieRenderCapture.parsePlanRequest(
        new URLSearchParams("at=1&grid=-1,-1,1,1&marks=grid"),
      ),
      subject: undeclared,
      cuts: [],
    })).cells.length,
    1,
  );
});

describe("stable identities", (): void => {
  /** Two metres up, unrotated and unscaled. */
  const RAISED: IAutoMovieTransform = {
    translation: { x: 0, y: 2, z: 0 },
    rotation: { x: 0, y: 0, z: 0, w: 1 },
    scale: { x: 1, y: 1, z: 1 },
  };

  /**
   * A staged model given display names still matches the stable ids its build-up
   * names it by, as a lineage subject id names it.
   *
   * Scenarios:
   *
   * 1. A model `shed` named `Garden shed`, with a part `slab` named `Concrete slab`
   *    and an unnamed part `roof`, is described with one drawable per drawn part
   *    at its display path, each listing the identity path the ids give it.
   * 2. A build-up naming `shed/slab` and `shed/roof` is planned under
   *    `stages=color`: the foundation cell hides `shed/roof` and colours
   *    `shed/slab` in the first stage colour. The same subject without the
   *    identity paths is refused for parts matching no drawn object.
   * 3. That cell's request, applied to the built scene, hides the roof mesh and
   *    colours the slab mesh, so the ids reach the drawn objects.
   * 4. Display-name patterns keep their meaning, `hide=Garden shed/roof` and
   *    `hide=Concrete slab` each hide their mesh, and a pattern matching neither
   *    a name nor an id is still refused.
   */
  test("describes display-named parts with the identity paths a staged capture matches them by", (): void => {
    const model: IAutoMovieModel = {
      ...createModel(null),
      id: "shed",
      name: "Garden shed",
      parts: [
        {
          ...primitivePart("slab", {
            type: "box",
            width: 2,
            height: 0.2,
            depth: 2,
          }),
          name: "Concrete slab",
        },
        primitivePart(
          "roof",
          { type: "box", width: 2.4, height: 0.4, depth: 2.4 },
          RAISED,
        ),
      ],
    };
    const built: IAutoMovieRenderModelObject =
      AutoMovieRenderSceneLayout.buildModel(model);
    const slab: THREE.Mesh = built.parts.get("slab")! as THREE.Mesh;
    const roof: THREE.Mesh = built.parts.get("roof")! as THREE.Mesh;
    const scene: THREE.Scene = new THREE.Scene();
    scene.add(built.object);
    scene.updateMatrixWorld(true);
    const draw: IAutoMovieRenderDrawScene = {
      scene,
      camera: new THREE.PerspectiveCamera(),
      durationSeconds: 2,
      fps: 30,
      width: 32,
      height: 18,
      buildup: {
        stages: [
          { id: "foundation", label: "foundation" },
          { id: "roof", label: "roof" },
        ],
        parts: [
          { pattern: "shed/slab", enters: "foundation", leaves: null },
          { pattern: "shed/roof", enters: "roof", leaves: null },
        ],
      },
      seek: async (): Promise<void> => {},
      dispose: (): void => {},
    };

    // 1. Drawables at display paths with their identity paths.
    const subject: IAutoMovieCaptureSubject = describeDrawScene("shed", draw);
    assert.deepEqual(subject.drawables.map(
        (drawable: IAutoMovieInspectionDrawable): [string, string[] | null] => [
          drawable.path,
          drawable.identities ?? null,
        ],
      ),
      [
        ["Garden shed/Concrete slab", ["shed/slab"]],
        ["Garden shed/roof", ["shed/roof"]],
      ],
    );

    // 2. The build-up is admitted by identity and staged.
    function plan(of: IAutoMovieCaptureSubject): ReturnType<typeof AutoMovieRenderCapture.plan> {
      return AutoMovieRenderCapture.plan({
        request: AutoMovieRenderCapture.parsePlanRequest(
          new URLSearchParams("at=1&shade=clay&stages=color"),
        ),
        subject: of,
        cuts: [],
      });
    }
    const blue: number = AutoMovieRenderInspectionPalette.stage[0]!.color;
    const foundation: IAutoMovieCaptureCell = requireVideoValue(plan(subject)).cells[0]!;
    assert.deepEqual([foundation.stage?.id, foundation.request.hide, foundation.request.color],
      ["foundation", ["shed/roof"], [{ pattern: "shed/slab", color: blue }]],
    );
    assert.match(
      captureRefusalReason(
        plan({
            ...subject,
            drawables: subject.drawables.map(
              ({
                identities: _identities,
                ...drawable
              }: IAutoMovieInspectionDrawable): IAutoMovieInspectionDrawable =>
                drawable,
            ),
        }),
      ),
      /match no drawn object: shed\/slab, shed\/roof/u,
    );

    // 3. The cell's request reaches the drawn meshes.
    const staged: IAutoMovieRenderInspectionHandle =
      AutoMovieRenderInspection.apply({ scene, request: foundation.request });
    const material: THREE.Material = singleMaterial(slab.material);
    assert.deepEqual([
        roof.layers.mask,
        slab.layers.mask !== 0,
        AutoMovieRenderThreeKind.isMeshLambertMaterial(material)
          ? material.color.getHex()
          : null,
      ],
      [0, true, blue],
    );
    staged.restore();

    // 4. Display names keep their meaning.
    function hides(pattern: string, mesh: THREE.Mesh): boolean {
      const handle: IAutoMovieRenderInspectionHandle =
        AutoMovieRenderInspection.apply({
          scene,
          request: InspectionScene.ask({ hide: [pattern] }),
        });
      const hidden: boolean = mesh.layers.mask === 0;
      handle.restore();
      return hidden;
    }
    assert.deepEqual([hides("Garden shed/roof", roof), hides("Concrete slab", slab)],
      [true, true],
    );
    assert.throws((): void => {
      AutoMovieRenderInspection.apply({
        scene,
        request: InspectionScene.ask({ hide: ["shed/door"] }),
      });
    });
  });

  test("describes the sound events its subject lowers, lowering them once", (): void => {
    let lowered: number = 0;
    const events: IAutoMovieMixFilmSound.IEvents = { events: [] };
    const silent: IAutoMovieRenderDrawScene = {
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(),
      durationSeconds: 1,
      fps: 24,
      width: 4,
      height: 4,
      sound: { lines: [], cues: [], speakers: [] },
      seek: async (): Promise<void> => {},
      dispose: (): void => {},
    };
    const subject: IAutoMovieRenderDrawScene = {
      ...silent,
      soundEvents: (): IAutoMovieMixFilmSound.IEvents => {
        ++lowered;
        return events;
      },
    };
    assert.equal(describeDrawScene("film", subject).soundEvents, events);
    assert.equal(lowered, 1);
    assert.equal("soundEvents" in describeDrawScene("film", silent), false);
    const prepared: IAutoMovieMixFilmSound.IEventPreparation = {
      success: false, value: events, errors: [{
        domain: "constraint", kind: "coverage", severity: "error",
        path: '$input.shots["missing"]', value: "missing",
        expected: "A source for the played shot", reason: "The shot has no sound source",
        fix: "Supply the sound source.",
      }],
    };
    const described: ReturnType<typeof describeDrawScene> = describeDrawScene("film", {
      ...silent,
      prepareSoundEvents: (): IAutoMovieMixFilmSound.IEventPreparation => {
        ++lowered;
        return prepared;
      },
    });
    assert.equal(described.soundEventPreparation, prepared);
    assert.equal(lowered, 2);
  });
});
