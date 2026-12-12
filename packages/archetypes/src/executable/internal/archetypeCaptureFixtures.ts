import { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import { AutoMovieArchetypeBar } from "../../architecture/AutoMovieArchetypeBar";
import { AutoMovieArchetypeBeerTap } from "../../architecture/AutoMovieArchetypeBeerTap";
import { AutoMovieArchetypeBin } from "../../architecture/AutoMovieArchetypeBin";
import { AutoMovieArchetypeBoard } from "../../architecture/AutoMovieArchetypeBoard";
import { AutoMovieArchetypeCellFront } from "../../architecture/AutoMovieArchetypeCellFront";
import { AutoMovieArchetypeControl } from "../../architecture/AutoMovieArchetypeControl";
import { AutoMovieArchetypeDoor } from "../../architecture/AutoMovieArchetypeDoor";
import { AutoMovieArchetypeElevator } from "../../architecture/AutoMovieArchetypeElevator";
import { AutoMovieArchetypeGate } from "../../architecture/AutoMovieArchetypeGate";
import { AutoMovieArchetypeHandhold } from "../../architecture/AutoMovieArchetypeHandhold";
import { AutoMovieArchetypeHatch } from "../../architecture/AutoMovieArchetypeHatch";
import { AutoMovieArchetypeLadder } from "../../architecture/AutoMovieArchetypeLadder";
import { AutoMovieArchetypeMachine } from "../../architecture/AutoMovieArchetypeMachine";
import { AutoMovieArchetypeMirror } from "../../architecture/AutoMovieArchetypeMirror";
import { AutoMovieArchetypeObstacle } from "../../architecture/AutoMovieArchetypeObstacle";
import { AutoMovieArchetypeRamp } from "../../architecture/AutoMovieArchetypeRamp";
import { AutoMovieArchetypeSaloonDoor } from "../../architecture/AutoMovieArchetypeSaloonDoor";
import { AutoMovieArchetypeSanitary } from "../../architecture/AutoMovieArchetypeSanitary";
import { AutoMovieArchetypeStairs } from "../../architecture/AutoMovieArchetypeStairs";
import { AutoMovieArchetypeStreetFixture } from "../../architecture/AutoMovieArchetypeStreetFixture";
import { AutoMovieArchetypeSwitch } from "../../architecture/AutoMovieArchetypeSwitch";
import { AutoMovieArchetypeValve } from "../../architecture/AutoMovieArchetypeValve";
import { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";
import { AutoMovieArchetypeWindow } from "../../architecture/AutoMovieArchetypeWindow";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { archetypeCaptureKinds } from "./capture-subjects/archetypeCaptureKinds";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";

/**
 * The capture catalog's building subjects: doors and the windows, switches and
 * controls beside them, the climbing aids, the fixtures, the obstacles and the
 * street, each every kind of its producers at the middle of their bands.
 *
 * @returns The subjects by name, in the catalog's order.
 */
export function archetypeCaptureFixtures(): Readonly<Record<string, ArchetypeCaptureSubjectFactory>> {
  return {
    doors: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
      "door-lever-right": requireArchetypeFixture(AutoMovieArchetypeDoor.create({ hardware: "lever" })),
      "door-knob-left": requireArchetypeFixture(AutoMovieArchetypeDoor.create({
        hinge: "left",
        hardware: "knob",
      })),
      "door-plate-right": requireArchetypeFixture(AutoMovieArchetypeDoor.create({ hardware: "plate" })),
      "door-sliding-left": requireArchetypeFixture(AutoMovieArchetypeDoor.create({
        kind: "sliding",
        hinge: "left",
      })),
      ...archetypeCaptureKinds(
        "window",
        AutoMovieArchetypeWindow.KINDS,
        (kind: AutoMovieArchetypeWindow.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeWindow.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "switch",
        AutoMovieArchetypeSwitch.KINDS,
        (kind: AutoMovieArchetypeSwitch.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeSwitch.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "control",
        AutoMovieArchetypeControl.KINDS,
        (kind: AutoMovieArchetypeControl.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeControl.create({ kind })),
      ),
      hatch: requireArchetypeFixture(AutoMovieArchetypeHatch.create()),
      beerTap: requireArchetypeFixture(AutoMovieArchetypeBeerTap.create()),
    }),
    climbing: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
      stairs: requireArchetypeFixture(AutoMovieArchetypeStairs.create({ steps: 8 })),
      ramp: requireArchetypeFixture(AutoMovieArchetypeRamp.create()),
      ...archetypeCaptureKinds(
        "ladder",
        AutoMovieArchetypeLadder.KINDS,
        (kind: AutoMovieArchetypeLadder.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeLadder.create({ kind, rungs: 8 })),
      ),
      ...archetypeCaptureKinds(
        "bar",
        AutoMovieArchetypeBar.KINDS,
        (kind: AutoMovieArchetypeBar.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeBar.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "wall",
        AutoMovieArchetypeWall.KINDS,
        (kind: AutoMovieArchetypeWall.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeWall.create({ kind })),
      ),
    }),
    fixtures: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
      ...archetypeCaptureKinds(
        "sanitary",
        AutoMovieArchetypeSanitary.KINDS,
        (kind: AutoMovieArchetypeSanitary.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeSanitary.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "appliance",
        AutoMovieArchetypeAppliance.KINDS,
        (kind: AutoMovieArchetypeAppliance.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeAppliance.create({ kind })),
      ),
    }),
    obstacles: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject(
      archetypeCaptureKinds(
        "obstacle",
        AutoMovieArchetypeObstacle.KINDS,
        (kind: AutoMovieArchetypeObstacle.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeObstacle.create({ kind })),
      ),
    ),
    street: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
      ...archetypeCaptureKinds(
        "streetFixture",
        AutoMovieArchetypeStreetFixture.KINDS,
        (kind: AutoMovieArchetypeStreetFixture.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeStreetFixture.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "bin",
        AutoMovieArchetypeBin.KINDS,
        (kind: AutoMovieArchetypeBin.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeBin.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "gate",
        AutoMovieArchetypeGate.KINDS,
        (kind: AutoMovieArchetypeGate.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeGate.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "machine",
        AutoMovieArchetypeMachine.KINDS,
        (kind: AutoMovieArchetypeMachine.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeMachine.create({ kind })),
      ),
      valve: requireArchetypeFixture(AutoMovieArchetypeValve.create()),
      elevator: requireArchetypeFixture(AutoMovieArchetypeElevator.create()),
      ...archetypeCaptureKinds(
        "handhold",
        AutoMovieArchetypeHandhold.KINDS,
        (kind: AutoMovieArchetypeHandhold.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeHandhold.create({ kind })),
      ),
      cellFront: requireArchetypeFixture(AutoMovieArchetypeCellFront.create(
        AutoMovieArchetypeCellFront.REFERENCE,
      )),
      saloonDoor: requireArchetypeFixture(AutoMovieArchetypeSaloonDoor.create()),
      ...archetypeCaptureKinds(
        "mirror",
        AutoMovieArchetypeMirror.KINDS,
        (kind: AutoMovieArchetypeMirror.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeMirror.create({ kind })),
      ),
      ...archetypeCaptureKinds(
        "board",
        AutoMovieArchetypeBoard.KINDS,
        (kind: AutoMovieArchetypeBoard.Kind): AutoMovieArchetype =>
          requireArchetypeFixture(AutoMovieArchetypeBoard.create({ kind })),
      ),
    }),
  };
}
