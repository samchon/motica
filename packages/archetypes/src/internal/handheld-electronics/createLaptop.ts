import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeUnits } from "../../core/AutoMovieArchetypeUnits";
import type { AutoMovieArchetypeLaptop } from "../../props/AutoMovieArchetypeLaptop";
import type { ILaptopRide } from "./ILaptopRide";
import { KEYBOARD_HARDWARE_LID } from "./KEYBOARD_HARDWARE_LID";
import { KEYBOARD_HARDWARE_LID_THICKNESS } from "./KEYBOARD_HARDWARE_LID_THICKNESS";
import type { KeyboardHardwareAffordance } from "./KeyboardHardwareAffordance";
import type { KeyboardHardwareDimension } from "./KeyboardHardwareDimension";
import { drawKeyboardHardware } from "./drawKeyboardHardware";
import type { AutoMovieArchetypeKeyboard } from "../../props/AutoMovieArchetypeKeyboard";

/**
 * Construct the laptop's open geometry once for both entry points. A named
 * producer may bind an actuator at the rear edge. The saved keyboard recipe
 * leaves its original screen and lid contacts fixed.
 */
export function createLaptop<Extra extends string = never>(
  params: Omit<AutoMovieArchetypeLaptop.IParams, "model"> & Pick<AutoMovieArchetypeKeyboard.IParams, "model">,
  seed?: number,
  articulate?: (
    builder: AutoMovieArchetypeBuilder<
      KeyboardHardwareAffordance | Extra,
      KeyboardHardwareDimension
    >,
    pivot: IAutoMovieVector3,
    tilt: number,
  ) => string,
): AutoMovieArchetype.IConstruction<
  KeyboardHardwareAffordance | Extra,
  KeyboardHardwareDimension
> {
  const admitted = drawKeyboardHardware<AutoMovieArchetypeLaptop.Display | Extra>(
    "laptop",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const rad: number = KEYBOARD_HARDWARE_LID * AutoMovieArchetypeUnits.DEGREE;
  // The bottom edge rests on the rear of the deck. The lid leans back from it.
  const up: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    Math.sin(rad),
    Math.cos(rad),
  );
  const out: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    -Math.cos(rad),
    Math.sin(rad),
  );
  const pivot: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.height,
    -d.depth / 2,
  );
  const face: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    pivot,
    AutoMovieEngineVector3.scale(up, d.depth / 2),
  );
  const inward: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
    out,
    -KEYBOARD_HARDWARE_LID_THICKNESS / 2,
  );
  builder.box(
    "lid",
    AutoMovieEngineVector3.create(
      d.width,
      d.depth,
      KEYBOARD_HARDWARE_LID_THICKNESS,
    ),
    AutoMovieEngineVector3.add(face, inward),
    {
      color: "#8a8d91",
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.create(1, 0, 0),
)(
        90 - KEYBOARD_HARDWARE_LID,
      ),
    },
  );
  const carrier: string | undefined = articulate?.(
    builder,
    pivot,
    KEYBOARD_HARDWARE_LID,
  );
  const ride: ILaptopRide =
    carrier === undefined ? {} : { rides: carrier };
  builder.affordance({
    id: "screen",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      face,
      out,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.depth,
    ...ride,
  });
  const top: IAutoMovieVector3 = AutoMovieEngineVector3.add(
    AutoMovieEngineVector3.add(
      pivot,
      AutoMovieEngineVector3.scale(up, d.depth),
    ),
    inward,
  );
  builder.affordance({
    id: "lid",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      top,
      out,
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: KEYBOARD_HARDWARE_LID_THICKNESS,
    length: d.width / 3,
    ...ride,
  });
  return { success: true, value: builder.build(d.mass) };
}
