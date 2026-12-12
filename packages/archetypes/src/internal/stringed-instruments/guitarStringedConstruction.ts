import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { STRINGED_CONSTRUCTION_EBONY } from "./STRINGED_CONSTRUCTION_EBONY";
import { STRINGED_CONSTRUCTION_ESTIMATES } from "./STRINGED_CONSTRUCTION_ESTIMATES";
import { STRINGED_CONSTRUCTION_FRETS } from "./STRINGED_CONSTRUCTION_FRETS";
import { STRINGED_CONSTRUCTION_JOINT } from "./STRINGED_CONSTRUCTION_JOINT";
import { STRINGED_CONSTRUCTION_WOOD } from "./STRINGED_CONSTRUCTION_WOOD";
import type { StringedConstructionBuilder } from "./StringedConstructionBuilder";
import type { StringedConstructionDrawn } from "./StringedConstructionDrawn";
import { fretStringedConstruction } from "./fretStringedConstruction";
import { stringsStringedConstruction } from "./stringsStringedConstruction";

/**
 * A steel-string guitar lying on its back: the body from its tail at `-X` to
 * the neck joint at the origin's `X`, the neck from there to the nut at the
 * fourteenth fret's distance, and the headstock beyond.
 *
 * The strings and frets lie in the soundboard's plane, the body's depth above
 * the floor. `fret<n>` is the place a fingertip stops the strings behind the
 * `n`th fret, the middle of the space from fret `n - 1`, a bar across the
 * fingerboard; `string<n>` each string from the nut to the saddle, `string1`
 * the high E on the `-Z` edge, the outer strings as far apart at the nut as
 * the nut is wide; `neck` the neck between the nut and the body, gripped by
 * the fretting hand; `body` the soundboard between the neck's end and the
 * saddle, where the strumming hand meets the strings.
 *
 * @param builder The builder to fill.
 * @param d The drawn dimensions.
 */
export function guitarStringedConstruction(builder: StringedConstructionBuilder, d: StringedConstructionDrawn): void {
  const scale: number = d.scale!;
  const top: number = d.bodyDepth!;
  const bodyLength: number = d.bodyLength!;
  const bodyWidth: number = d.bodyWidth!;
  const bodyCenterX: number = -bodyLength / 2;
  const nutX: number = fretStringedConstruction(
    scale,
    STRINGED_CONSTRUCTION_JOINT,
  );
  const saddleX: number = nutX - scale;
  const nutWidth: number = d.nut!;
  const saddleWidth: number = d.saddle!;
  function boardWidth(x: number): number {
    return nutWidth + ((saddleWidth - nutWidth) * (nutX - x)) / scale;
  }
  builder.box(
    "body",
    AutoMovieEngineVector3.create(bodyLength, top, bodyWidth),
    AutoMovieEngineVector3.create(bodyCenterX, top / 2, 0),
    { color: STRINGED_CONSTRUCTION_WOOD },
  );
  builder.affordance({
    id: "lap",
    kind: "surface",
    materialPart: "body",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(bodyCenterX, top / 2, bodyWidth / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: bodyLength,
    depth: top,
  });
  builder.affordance({
    id: "strapTail",
    kind: "hook",
    materialPart: "body",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(-bodyLength, top / 2, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  builder.affordance({
    id: "strapHeel",
    kind: "hook",
    materialPart: "body",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top / 2, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  builder.box(
    "neck",
    AutoMovieEngineVector3.create(
      nutX,
      STRINGED_CONSTRUCTION_ESTIMATES.neck,
      boardWidth(nutX / 2),
    ),
    AutoMovieEngineVector3.create(
      nutX / 2,
      top - STRINGED_CONSTRUCTION_ESTIMATES.neck / 2,
      0,
    ),
    { color: STRINGED_CONSTRUCTION_EBONY },
  );
  builder.box(
    "headstock",
    AutoMovieEngineVector3.create(
      STRINGED_CONSTRUCTION_ESTIMATES.head,
      STRINGED_CONSTRUCTION_ESTIMATES.neck / 2,
      nutWidth * 1.6,
    ),
    AutoMovieEngineVector3.create(
      nutX + STRINGED_CONSTRUCTION_ESTIMATES.head / 2,
      top - STRINGED_CONSTRUCTION_ESTIMATES.neck / 4,
      0,
    ),
    { color: STRINGED_CONSTRUCTION_WOOD },
  );
  for (let n: number = 1; n <= STRINGED_CONSTRUCTION_FRETS; n++) {
    const x: number = nutX - (fretStringedConstruction(scale, n - 1) + fretStringedConstruction(scale, n)) / 2;
    builder.affordance({
      id: `fret${n}`,
      kind: "bar",
      symmetry: "half",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, top, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      length: boardWidth(x),
    });
  }
  stringsStringedConstruction(
    builder,
    6,
    AutoMovieEngineVector3.create(nutX, top, 0),
    AutoMovieEngineVector3.create(saddleX, top, 0),
    nutWidth,
    saddleWidth,
  );
  builder.affordance({
    id: "neck",
    kind: "bar",
    symmetry: "half",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(nutX / 2, top, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    length: nutX,
  });
  builder.affordance({
    id: "body",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(saddleX / 2, top, 0),
    ),
    extent: null,
    width: -saddleX,
    depth: saddleWidth,
  });
}
