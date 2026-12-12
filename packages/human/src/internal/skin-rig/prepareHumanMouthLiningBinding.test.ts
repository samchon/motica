import assert from "node:assert/strict";
import { describe, test } from "vitest";
import type {
  IAutoMovieHumanOralAnatomy,
  IAutoMovieHumanToothPlacement,
} from "@automovie/interface";

import { humanMouthContactAt } from "../head/mouth/humanMouthContactAt";
import { createHumanSkinTubeFace } from "../test/skin-rig/createHumanSkinTubeFace";
import { prepareHumanMouthLiningBinding } from "./prepareHumanMouthLiningBinding";

describe("prepareHumanMouthLiningBinding", (): void => {
  const mouth: IAutoMovieHumanOralAnatomy = createHumanSkinTubeFace().mouth;
  const bind = prepareHumanMouthLiningBinding(mouth);
  const right = (jaw: "upper" | "lower"): IAutoMovieHumanToothPlacement[] =>
    mouth.teeth.filter(
      (t: IAutoMovieHumanToothPlacement): boolean =>
        t.jaw === jaw && t.neck[2] > 0,
    );
  const lingual = (t: IAutoMovieHumanToothPlacement): number =>
    t.neck[0] - (t.out[0] * t.crown.depth) / 2;
  // Half the fornix's height over the contact line, above or below the plane.
  const contact: number = humanMouthContactAt(mouth, 0);
  const above: number =
    contact + (mouth.vestibule.y + mouth.vestibule.up - mouth.contact[0]!) / 2;
  const below: number =
    contact - (mouth.contact[0]! - (mouth.vestibule.y - mouth.vestibule.down)) / 2;
  const [upperCentral] = right("upper");
  const [lowerCentral] = right("lower");

  test("binds the palate behind the upper incisors to the head and the floor behind the lower ones to the jaw", (): void => {
    assert.deepEqual(bind([lingual(upperCentral!) - 3, above, 0]), {
      share: 0,
      bound: true,
    });
    assert.deepEqual(bind([lingual(lowerCentral!) - 3, below, 0]), {
      share: 1,
      bound: true,
    });
  });

  test("leaves the vestibule before the arches and the cheek behind the last molar free", (): void => {
    const labial: number =
      upperCentral!.neck[0] + (upperCentral!.out[0] * upperCentral!.crown.depth) / 2;
    assert.equal(bind([labial + 1, above, 0]).bound, false);
    const molars: IAutoMovieHumanToothPlacement[] = right("upper");
    const last: IAutoMovieHumanToothPlacement = molars[molars.length - 1]!;
    assert.equal(bind([last.neck[0] - 8, above, last.neck[2] + 4]).bound, false);
  });
});
