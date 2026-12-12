import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";

import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IKeyboardHardwareDrawResult } from "./IKeyboardHardwareDrawResult";
import type { IKeyboardHardwareModel } from "./IKeyboardHardwareModel";
import type { IKeyboardHardwareParams } from "./IKeyboardHardwareParams";
import { KEYBOARD_HARDWARE_BANDS } from "./KEYBOARD_HARDWARE_BANDS";
import { KEYBOARD_HARDWARE_MARGIN } from "./KEYBOARD_HARDWARE_MARGIN";
import { KEYBOARD_HARDWARE_MODELS } from "./KEYBOARD_HARDWARE_MODELS";
import { KEYBOARD_HARDWARE_PITCH } from "./KEYBOARD_HARDWARE_PITCH";
import { KEYBOARD_HARDWARE_UNITS } from "./KEYBOARD_HARDWARE_UNITS";
import type { KeyboardHardwareDimension } from "./KeyboardHardwareDimension";
import type { KeyboardHardwareDrawContact } from "./KeyboardHardwareDrawContact";
import type { KeyboardHardwareKind } from "./KeyboardHardwareKind";
import type { KeyboardHardwareModel } from "./KeyboardHardwareModel";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * Draws the original dimensions in metres and builds the base and key
 * contacts.
 */
export function drawKeyboardHardware<Id extends string>(
  kind: KeyboardHardwareKind,
  params: Omit<IKeyboardHardwareParams, "kind">,
  seed: number | undefined,
): AutoMovieArchetype.IAdmission<IKeyboardHardwareDrawResult<Id>> {
  if (!Object.hasOwn(KEYBOARD_HARDWARE_BANDS, kind))
    return refuseArchetypeVariant("keyboard", "kind", kind, KEYBOARD_HARDWARE_BANDS);
  const errors: IAutoMovieArchetypeError[] = [];
  const drawKeyboardHardware: AutoMovieArchetypeDrawSession<KeyboardHardwareDimension> =
    new AutoMovieArchetypeDrawSession<KeyboardHardwareDimension>(
      "keyboard",
      KEYBOARD_HARDWARE_UNITS,
      seed,
      params,
      errors,
    );
  const drawn: Partial<Record<KeyboardHardwareDimension, number>> = drawKeyboardHardware.dimensions(
    KEYBOARD_HARDWARE_BANDS[kind],
  );
  // Each kind is one of Apple's read models whole.
  const model: IKeyboardHardwareModel = drawKeyboardHardware.model<KeyboardHardwareModel>(
    "model",
    params.model,
    KEYBOARD_HARDWARE_MODELS[kind],
  );
  const read: Partial<Record<KeyboardHardwareDimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  const d: Record<KeyboardHardwareDimension, number> = {
    width: read.width!,
    depth: read.depth!,
    height: read.height!,
    mass: read.mass!,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<KeyboardHardwareDrawContact | Id, KeyboardHardwareDimension> =
    new AutoMovieArchetypeBuilder({
      material: "composite",
      acoustic: "plastic",
      id: params.id,
      name: kind,
      draw: drawKeyboardHardware,
    });
  builder.box(
    "base",
    AutoMovieEngineVector3.create(d.width, d.height, d.depth),
    AutoMovieEngineVector3.create(0, d.height / 2, 0),
    {
      color: kind === "laptop" ? "#8a8d91" : "#2c2f33",
    },
  );
  // The key field: five rows deep from a margin at the front, as wide as
  // the base less a margin each side.
  const rows: number = 5 * KEYBOARD_HARDWARE_PITCH;
  const front: number = d.depth / 2 - KEYBOARD_HARDWARE_MARGIN;
  builder.affordance({
    id: "keys",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, front - rows / 2),
    ),
    extent: null,
    width: d.width - 2 * KEYBOARD_HARDWARE_MARGIN,
    depth: rows,
  });
  builder.affordance({
    id: "homeRow",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        d.height,
        front - 2.5 * KEYBOARD_HARDWARE_PITCH,
      ),
    ),
    extent: null,
    width: 10 * KEYBOARD_HARDWARE_PITCH,
    depth: KEYBOARD_HARDWARE_PITCH,
  });
  return { success: true, value: { builder, d } };
}
