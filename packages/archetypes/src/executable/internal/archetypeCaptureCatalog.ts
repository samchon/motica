import type { IAutoMovieResult } from "@automovie/interface";

import { AutoMovieArchetypeBird } from "../../animals/AutoMovieArchetypeBird";
import { AutoMovieArchetypeEquineGait } from "../../animals/AutoMovieArchetypeEquineGait";
import { AutoMovieArchetypeFish } from "../../animals/AutoMovieArchetypeFish";
import { AutoMovieArchetypeHorse } from "../../animals/AutoMovieArchetypeHorse";
import { AutoMovieArchetypeInsect } from "../../animals/AutoMovieArchetypeInsect";
import { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { AutoMovieArchetypeSnake } from "../../animals/AutoMovieArchetypeSnake";
import { AutoMovieArchetypeAppliance } from "../../architecture/AutoMovieArchetypeAppliance";
import { AutoMovieArchetypeDoor } from "../../architecture/AutoMovieArchetypeDoor";
import { AutoMovieArchetypeSanitary } from "../../architecture/AutoMovieArchetypeSanitary";
import { AutoMovieArchetypeWindow } from "../../architecture/AutoMovieArchetypeWindow";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeRide } from "../../core/AutoMovieArchetypeRide";
import { AutoMovieArchetypeBarrel } from "../../furniture/AutoMovieArchetypeBarrel";
import { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import { AutoMovieArchetypeConsole } from "../../furniture/AutoMovieArchetypeConsole";
import { AutoMovieArchetypeHighChair } from "../../furniture/AutoMovieArchetypeHighChair";
import { AutoMovieArchetypeLectern } from "../../furniture/AutoMovieArchetypeLectern";
import { AutoMovieArchetypeLoad } from "../../furniture/AutoMovieArchetypeLoad";
import { AutoMovieArchetypeSafe } from "../../furniture/AutoMovieArchetypeSafe";
import { AutoMovieArchetypeSeat } from "../../furniture/AutoMovieArchetypeSeat";
import { AutoMovieArchetypeShowcase } from "../../furniture/AutoMovieArchetypeShowcase";
import { AutoMovieArchetypeStorage } from "../../furniture/AutoMovieArchetypeStorage";
import { AutoMovieArchetypeTable } from "../../furniture/AutoMovieArchetypeTable";
import { AutoMovieArchetypeBalanceBeam } from "../../gym/AutoMovieArchetypeBalanceBeam";
import { AutoMovieArchetypeBoxingGlove } from "../../gym/AutoMovieArchetypeBoxingGlove";
import { AutoMovieArchetypeHeavyBag } from "../../gym/AutoMovieArchetypeHeavyBag";
import { AutoMovieArchetypeRhythmicBall } from "../../gym/AutoMovieArchetypeRhythmicBall";
import { AutoMovieArchetypeStillRings } from "../../gym/AutoMovieArchetypeStillRings";
import { AutoMovieArchetypeUnevenBars } from "../../gym/AutoMovieArchetypeUnevenBars";
import { AutoMovieArchetypeWoodenDummy } from "../../gym/AutoMovieArchetypeWoodenDummy";
import { AutoMovieArchetypeInstrument } from "../../music/AutoMovieArchetypeInstrument";
import { AutoMovieArchetypeMicrophone } from "../../music/AutoMovieArchetypeMicrophone";
import { AutoMovieArchetypeFireRing } from "../../nature/AutoMovieArchetypeFireRing";
import { AutoMovieArchetypeFlower } from "../../nature/AutoMovieArchetypeFlower";
import { AutoMovieArchetypeGrass } from "../../nature/AutoMovieArchetypeGrass";
import { AutoMovieArchetypeRock } from "../../nature/AutoMovieArchetypeRock";
import { AutoMovieArchetypeShrub } from "../../nature/AutoMovieArchetypeShrub";
import { AutoMovieArchetypeTent } from "../../nature/AutoMovieArchetypeTent";
import { AutoMovieArchetypeTree } from "../../nature/AutoMovieArchetypeTree";
import { AutoMovieArchetypeBag } from "../../props/AutoMovieArchetypeBag";
import { AutoMovieArchetypeBox } from "../../props/AutoMovieArchetypeBox";
import { AutoMovieArchetypeCareItem } from "../../props/AutoMovieArchetypeCareItem";
import { AutoMovieArchetypeCloth } from "../../props/AutoMovieArchetypeCloth";
import { AutoMovieArchetypeCord } from "../../props/AutoMovieArchetypeCord";
import { AutoMovieArchetypeDevice } from "../../props/AutoMovieArchetypeDevice";
import { AutoMovieArchetypeDrinkware } from "../../props/AutoMovieArchetypeDrinkware";
import { AutoMovieArchetypeFood } from "../../props/AutoMovieArchetypeFood";
import { AutoMovieArchetypeHandcuffs } from "../../props/AutoMovieArchetypeHandcuffs";
import { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import { AutoMovieArchetypeLongTool } from "../../props/AutoMovieArchetypeLongTool";
import { AutoMovieArchetypeMobilityAid } from "../../props/AutoMovieArchetypeMobilityAid";
import { AutoMovieArchetypeSmoking } from "../../props/AutoMovieArchetypeSmoking";
import { AutoMovieArchetypeStationery } from "../../props/AutoMovieArchetypeStationery";
import { AutoMovieArchetypeTableware } from "../../props/AutoMovieArchetypeTableware";
import { AutoMovieArchetypeTool } from "../../props/AutoMovieArchetypeTool";
import { AutoMovieArchetypeUmbrella } from "../../props/AutoMovieArchetypeUmbrella";
import { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import { AutoMovieArchetypeCue } from "../../sport/AutoMovieArchetypeCue";
import { AutoMovieArchetypeCueTable } from "../../sport/AutoMovieArchetypeCueTable";
import { AutoMovieArchetypeGoal } from "../../sport/AutoMovieArchetypeGoal";
import { AutoMovieArchetypeHighJump } from "../../sport/AutoMovieArchetypeHighJump";
import { AutoMovieArchetypePoolEdge } from "../../sport/AutoMovieArchetypePoolEdge";
import { AutoMovieArchetypeSkateboard } from "../../sport/AutoMovieArchetypeSkateboard";
import { AutoMovieArchetypeSki } from "../../sport/AutoMovieArchetypeSki";
import { AutoMovieArchetypeStick } from "../../sport/AutoMovieArchetypeStick";
import { AutoMovieArchetypeSurfboard } from "../../sport/AutoMovieArchetypeSurfboard";
import { AutoMovieArchetypeAircraft } from "../../vehicles/AutoMovieArchetypeAircraft";
import { AutoMovieArchetypeBicycle } from "../../vehicles/AutoMovieArchetypeBicycle";
import { AutoMovieArchetypeBoat } from "../../vehicles/AutoMovieArchetypeBoat";
import { AutoMovieArchetypeCar } from "../../vehicles/AutoMovieArchetypeCar";
import { AutoMovieArchetypeCart } from "../../vehicles/AutoMovieArchetypeCart";
import { AutoMovieArchetypeDeck } from "../../vehicles/AutoMovieArchetypeDeck";
import { AutoMovieArchetypeHelicopter } from "../../vehicles/AutoMovieArchetypeHelicopter";
import { AutoMovieArchetypeMotorcycle } from "../../vehicles/AutoMovieArchetypeMotorcycle";
import { AutoMovieArchetypeWheelchair } from "../../vehicles/AutoMovieArchetypeWheelchair";
import { AutoMovieArchetypeLongGun } from "../../weapons/AutoMovieArchetypeLongGun";
import { archetypeCaptureAnimals } from "./archetypeCaptureAnimals";
import { archetypeCaptureArmoury } from "./archetypeCaptureArmoury";
import { archetypeCaptureBreakage } from "./archetypeCaptureBreakage";
import { archetypeCaptureCarOpenings } from "./archetypeCaptureCarOpenings";
import { archetypeCaptureDogGaits } from "./archetypeCaptureDogGaits";
import { archetypeCaptureExtendedArmoury } from "./archetypeCaptureExtendedArmoury";
import { archetypeCaptureFixtures } from "./archetypeCaptureFixtures";
import { archetypeCaptureQuadrupeds } from "./archetypeCaptureQuadrupeds";
import { archetypeCaptureReferenceAnimals } from "./archetypeCaptureReferenceAnimals";
import { archetypeCaptureRest } from "./archetypeCaptureRest";
import { archetypeCaptureSupportProps } from "./archetypeCaptureSupportProps";
import { archetypeCaptureTrajectory } from "./archetypeCaptureTrajectory";
import type { ArchetypeCaptureSubjectFactory } from "./capture-subjects/ArchetypeCaptureSubjectFactory";
import type { IArchetypeCaptureSubject } from "./capture-subjects/IArchetypeCaptureSubject";
import { archetypeCaptureKinds } from "./capture-subjects/archetypeCaptureKinds";
import { createMovingArchetypeCaptureSubject } from "./capture-subjects/createMovingArchetypeCaptureSubject";
import { createStillArchetypeCaptureSubject } from "./capture-subjects/createStillArchetypeCaptureSubject";
import { requireArchetypeFixture } from "../../internal/seeded-parameters/requireArchetypeFixture";
import { readArchetypeOperation } from "../../internal/seeded-parameters/readArchetypeOperation";

/**
 * The archetypes the capture subjects module draws, by subject name: subjects
 * that each hold every kind of a few related producers at the middle of their
 * bands (a family's props take three), one holding the articulated states a
 * visual check has to see, and one per ride.
 *
 * This is an inspection list, not a registry: nothing in the package reads it
 * but `subjects.ts`, and a production calls the producers themselves.
 *
 * @returns The subjects by name.
 */
export function archetypeCaptureCatalog(): Readonly<
  Record<string, ArchetypeCaptureSubjectFactory>
> {
  // Each gait goes down one long straight, so a fixed side camera sees whole strides at the cruising speed.
  const gaits: Record<string, ArchetypeCaptureSubjectFactory> = {};
  for (const gait of AutoMovieArchetypeEquineGait.GAITS)
    gaits[`ride-horse-${gait}`] = (): IArchetypeCaptureSubject => {
      const horse: Extract<ReturnType<typeof AutoMovieArchetypeHorse.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeHorse.create());
      return createMovingArchetypeCaptureSubject(
        "horse",
        readArchetypeOperation(AutoMovieArchetypeQuadruped.ride(
          horse,
          {
            ...archetypeCaptureTrajectory,
            legs: [{ kind: "straight", length: 40 }],
            cruise: gait === "walk" ? 1.5 : gait === "trot" ? 4 : 6,
          },
          gait,
        )),
        horse,
      );
    };
  return {
    drinkware: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject(
        archetypeCaptureKinds(
          "drinkware",
          AutoMovieArchetypeDrinkware.KINDS,
          (kind: AutoMovieArchetypeDrinkware.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeDrinkware.create({ kind })),
        ),
      ),
    "small-props": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "device",
          AutoMovieArchetypeDevice.KINDS,
          (kind: AutoMovieArchetypeDevice.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeDevice.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "smoking",
          AutoMovieArchetypeSmoking.KINDS,
          (kind: AutoMovieArchetypeSmoking.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeSmoking.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "stationery",
          AutoMovieArchetypeStationery.KINDS,
          (kind: AutoMovieArchetypeStationery.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeStationery.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "care",
          AutoMovieArchetypeCareItem.KINDS,
          (kind: AutoMovieArchetypeCareItem.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeCareItem.create({ kind })),
        ),
      }),
    "carried-props": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "bag",
          AutoMovieArchetypeBag.KINDS,
          (kind: AutoMovieArchetypeBag.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeBag.create({ kind })),
        ),
        box: requireArchetypeFixture(AutoMovieArchetypeBox.create()),
        ...archetypeCaptureKinds(
          "tool",
          AutoMovieArchetypeTool.KINDS,
          (kind: AutoMovieArchetypeTool.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeTool.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "longTool",
          AutoMovieArchetypeLongTool.KINDS,
          (kind: AutoMovieArchetypeLongTool.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeLongTool.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "handcuffs",
          Object.keys(AutoMovieArchetypeHandcuffs.MODELS).filter(
            (model: string): model is AutoMovieArchetypeHandcuffs.Model =>
              model in AutoMovieArchetypeHandcuffs.MODELS,
          ),
          (model: AutoMovieArchetypeHandcuffs.Model): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeHandcuffs.create({ model })),
        ),
      }),
    tableware: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "tableware",
          AutoMovieArchetypeTableware.KINDS,
          (kind: AutoMovieArchetypeTableware.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeTableware.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "food",
          AutoMovieArchetypeFood.KINDS,
          (kind: AutoMovieArchetypeFood.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeFood.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "light",
          AutoMovieArchetypeLight.KINDS,
          (kind: AutoMovieArchetypeLight.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeLight.create({ kind })),
        ),
        umbrella: requireArchetypeFixture(AutoMovieArchetypeUmbrella.create()),
        "umbrella-open": requireArchetypeFixture(AutoMovieArchetypeUmbrella.create({ open: true })),
        ...archetypeCaptureKinds(
          "mobilityAid",
          AutoMovieArchetypeMobilityAid.KINDS,
          (kind: AutoMovieArchetypeMobilityAid.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeMobilityAid.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "vessel",
          AutoMovieArchetypeVessel.KINDS,
          (kind: AutoMovieArchetypeVessel.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeVessel.create({ kind })),
        ),
      }, {
        // Inspection room ceiling height. The pendant originates at its
        // ceiling hook, above the hanging cord and shade.
        "light-pendant": AutoMovieArchetypeFrame.upright({ x: 0, y: 2.4, z: 0 }),
      }),
    seats: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject(
        archetypeCaptureKinds(
          "seat",
          AutoMovieArchetypeSeat.KINDS,
          (kind: AutoMovieArchetypeSeat.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeSeat.create({ kind })),
        ),
      ),
    furniture: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "bed",
          AutoMovieArchetypeBed.KINDS,
          (kind: AutoMovieArchetypeBed.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeBed.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "table",
          AutoMovieArchetypeTable.KINDS,
          (kind: AutoMovieArchetypeTable.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeTable.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "storage",
          AutoMovieArchetypeStorage.KINDS,
          (kind: AutoMovieArchetypeStorage.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "load",
          AutoMovieArchetypeLoad.KINDS,
          (kind: AutoMovieArchetypeLoad.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeLoad.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "barrel",
          AutoMovieArchetypeBarrel.KINDS,
          (kind: AutoMovieArchetypeBarrel.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeBarrel.create({ kind })),
        ),
        highChair: requireArchetypeFixture(AutoMovieArchetypeHighChair.create()),
        lectern: requireArchetypeFixture(AutoMovieArchetypeLectern.create()),
        console: requireArchetypeFixture(AutoMovieArchetypeConsole.create()),
        safe: requireArchetypeFixture(AutoMovieArchetypeSafe.create()),
        showcase: requireArchetypeFixture(AutoMovieArchetypeShowcase.create()),
      }),
    ...archetypeCaptureFixtures(),
    vehicles: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "car",
          AutoMovieArchetypeCar.KINDS,
          (kind: AutoMovieArchetypeCar.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind })),
        ),
        bicycle: requireArchetypeFixture(AutoMovieArchetypeBicycle.create()),
        ...archetypeCaptureKinds(
          "motorcycle",
          AutoMovieArchetypeMotorcycle.KINDS,
          (kind: AutoMovieArchetypeMotorcycle.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeMotorcycle.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "cart",
          AutoMovieArchetypeCart.KINDS,
          (kind: AutoMovieArchetypeCart.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "wheelchair",
          AutoMovieArchetypeWheelchair.KINDS,
          (kind: AutoMovieArchetypeWheelchair.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeWheelchair.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "boat",
          AutoMovieArchetypeBoat.KINDS,
          (kind: AutoMovieArchetypeBoat.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeBoat.create({ kind })),
        ),
      }),
    deck: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        deck: requireArchetypeFixture(AutoMovieArchetypeDeck.create(AutoMovieArchetypeDeck.REFERENCE)),
      }),
    horse: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({ horse: requireArchetypeFixture(AutoMovieArchetypeHorse.create()) }),
      // The bird at rest, and with both wings raised 40 degrees and the hands
      // swept 60 degrees back, so a still shows each hinge's sense.
      bird: (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
        bird: requireArchetypeFixture(AutoMovieArchetypeBird.create()),
        "bird-raised": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeBird.create()).articulate({
          leftShoulder: 40,
          rightShoulder: 40,
          leftWrist: 60,
          rightWrist: 60,
        })),
      }),
    // The snake straight, and bent 30 degrees at every third joint.
    snake: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        snake: requireArchetypeFixture(AutoMovieArchetypeSnake.create()),
        "snake-bent": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeSnake.create()).articulate({
          segment3: 30,
          segment6: -30,
          segment9: 30,
        })),
      }),
    // The fish straight, and curled toward a C-start.
    fish: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        fish: requireArchetypeFixture(AutoMovieArchetypeFish.create()),
        "fish-curled": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeFish.create()).articulate({
          segment2: 20,
          segment3: 30,
          segment4: 30,
          segment5: 20,
        })),
      }),
    // The daisy upright, and its stem bent 30 degrees toward +Z.
    flower: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        flower: requireArchetypeFixture(AutoMovieArchetypeFlower.create()),
        "flower-bent": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeFlower.create()).articulate({ stem: 30 })),
      }),
    // The bluestem clump, and its culms bent 30 degrees toward +Z.
    grass: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        grass: requireArchetypeFixture(AutoMovieArchetypeGrass.create()),
        "grass-bent": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeGrass.create()).articulate({
          culm0: 30,
          culm1: 30,
          culm2: 30,
          culm3: 30,
          culm4: 30,
        })),
      }),
    // The boxwood, and its stems bent 10 degrees toward +Z.
    shrub: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        shrub: requireArchetypeFixture(AutoMovieArchetypeShrub.create()),
        "shrub-bent": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeShrub.create()).articulate({
          stem0: 10,
          stem1: 10,
          stem2: 10,
        })),
      }),
    // The towel, the sheet and the flag on its staff, and the rope and the lace, each at rest.
    textiles: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "cloth",
          AutoMovieArchetypeCloth.MODELS,
          (model: AutoMovieArchetypeCloth.Model): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeCloth.create({ model })),
        ),
        ...archetypeCaptureKinds(
          "cord",
          AutoMovieArchetypeCord.MODELS,
          (model: AutoMovieArchetypeCord.Model): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeCord.create({ model })),
        ),
      }),
    // The honey bee at mid-stroke, and with its wings folded back.
    insect: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        insect: requireArchetypeFixture(AutoMovieArchetypeInsect.create()),
        "insect-folded": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeInsect.create()).articulate({
          leftWing: 90,
          rightWing: 90,
        })),
      }),
    // The aircraft at rest, and its propeller a quarter turn round.
    aircraft: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        aircraft: requireArchetypeFixture(AutoMovieArchetypeAircraft.create()),
        "aircraft-turned": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeAircraft.create()).articulate({
          propeller: 90,
        })),
      }),
    // The helicopter at rest, and both rotors turned 45 degrees.
    helicopter: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        helicopter: requireArchetypeFixture(AutoMovieArchetypeHelicopter.create()),
        "helicopter-turned": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeHelicopter.create()).articulate({
          mainRotor: 45,
          tailRotor: 45,
        })),
      }),
    "balance-beam": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        beam: requireArchetypeFixture(AutoMovieArchetypeBalanceBeam.create()),
      }),
    "still-rings": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({ rings: requireArchetypeFixture(AutoMovieArchetypeStillRings.create()) }),
      "still-rings-posed": (): IArchetypeCaptureSubject => createStillArchetypeCaptureSubject({
        rings: requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeStillRings.create()).articulate({ leftPivot: -15, rightPivot: 30 })),
      }),
    "uneven-bars": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        bars: requireArchetypeFixture(AutoMovieArchetypeUnevenBars.create()),
      }),
    "wooden-dummy": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        dummy: requireArchetypeFixture(AutoMovieArchetypeWoodenDummy.create()),
      }),
    "rhythmic-ball": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ball: requireArchetypeFixture(AutoMovieArchetypeRhythmicBall.create()),
      }),
    nature: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "rock",
          AutoMovieArchetypeRock.KINDS,
          (kind: AutoMovieArchetypeRock.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeRock.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "fireRing",
          AutoMovieArchetypeFireRing.KINDS,
          (kind: AutoMovieArchetypeFireRing.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeFireRing.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "tent",
          AutoMovieArchetypeTent.KINDS,
          (kind: AutoMovieArchetypeTent.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeTent.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "tree",
          AutoMovieArchetypeTree.KINDS,
          (kind: AutoMovieArchetypeTree.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeTree.create({ kind })),
        ),
      }),
    ...archetypeCaptureArmoury(),
    ...archetypeCaptureSupportProps(),
    ...archetypeCaptureBreakage(),
    ...archetypeCaptureExtendedArmoury(),
    "car-rear-openings": archetypeCaptureCarOpenings,
    "animal-skeleton": archetypeCaptureAnimals,
    ...archetypeCaptureDogGaits(),
    ...archetypeCaptureReferenceAnimals(),
    ...archetypeCaptureQuadrupeds(),
    ...archetypeCaptureRest(),
    articulated: (): IArchetypeCaptureSubject => {
      const suitcase: Extract<ReturnType<typeof AutoMovieArchetypeBag.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeBag.create({ kind: "suitcase" }));
      const carbine: Extract<ReturnType<typeof AutoMovieArchetypeLongGun.create>, IAutoMovieResult.ISuccess<unknown>>["value"] =
        requireArchetypeFixture(AutoMovieArchetypeLongGun.create({ kind: "carbine" }));
      return createStillArchetypeCaptureSubject({
        "door-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeDoor.create({ hardware: "lever" })).articulate({ hinge: 70, latch: 45 })),
        "door-sliding-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeDoor.create({
          kind: "sliding",
        })).articulate({
          slide: 0.6,
        })),
        "chest-drawn": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind: "chest" })).articulate({ drawer2: 0.3, drawer3: 0.15 })),
        "wardrobe-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeStorage.create({ kind: "wardrobe" })).articulate({ leftDoor: 95, rightDoor: 45 })),
        "suitcase-drawn": requireArchetypeFixture(suitcase.articulate({
          telescope: suitcase.affordance("telescope").travel!,
        })),
        "window-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeWindow.create({
          kind: "casement",
        })).articulate({
          sash: 60,
        })),
        "book-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeStationery.create({
          kind: "book",
        })).articulate({
          hinge: 150,
        })),
        "car-doors-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeCar.create({ kind: "sedan" })).articulate({
          driverDoor: 65,
          passengerDoor: 30,
          wheel: 90,
        })),
        "bicycle-quarter": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeBicycle.create()).articulate({ crank: 90 })),
        "toilet-lid-down": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeSanitary.create({
          kind: "toilet",
        })).articulate({
          lid: AutoMovieArchetypeSanitary.LIFT,
        })),
        "fridge-open": requireArchetypeFixture(requireArchetypeFixture(AutoMovieArchetypeAppliance.create({
          kind: "refrigerator",
        })).articulate({
          fridgeDoor: 90,
        })),
        "carbine-extended": requireArchetypeFixture(carbine.articulate({
          stock: carbine.affordance("stock").travel!,
        })),
      });
    },
    "sport-venues": (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        "pole-vault": requireArchetypeFixture(AutoMovieArchetypeHighJump.create({ kind: "poleVault" })),
        ...archetypeCaptureKinds(
          "poolEdge",
          AutoMovieArchetypePoolEdge.KINDS,
          (kind: AutoMovieArchetypePoolEdge.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypePoolEdge.create({ kind })),
        ),
        boxingGlove: requireArchetypeFixture(AutoMovieArchetypeBoxingGlove.create()),
        heavyBag: requireArchetypeFixture(AutoMovieArchetypeHeavyBag.create()),
        ...archetypeCaptureKinds(
          "goal",
          AutoMovieArchetypeGoal.KINDS,
          (kind: AutoMovieArchetypeGoal.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeGoal.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "stick",
          AutoMovieArchetypeStick.KINDS,
          (kind: AutoMovieArchetypeStick.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeStick.create({ kind })),
        ),
        cue: requireArchetypeFixture(AutoMovieArchetypeCue.create()),
        cueTable: requireArchetypeFixture(AutoMovieArchetypeCueTable.create()),
        skateboard: requireArchetypeFixture(AutoMovieArchetypeSkateboard.create()),
        ski: requireArchetypeFixture(AutoMovieArchetypeSki.create()),
        surfboard: requireArchetypeFixture(AutoMovieArchetypeSurfboard.create()),
      }),
    music: (): IArchetypeCaptureSubject =>
      createStillArchetypeCaptureSubject({
        ...archetypeCaptureKinds(
          "instrument",
          AutoMovieArchetypeInstrument.KINDS,
          (kind: AutoMovieArchetypeInstrument.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeInstrument.create({ kind })),
        ),
        ...archetypeCaptureKinds(
          "microphone",
          AutoMovieArchetypeMicrophone.KINDS,
          (kind: AutoMovieArchetypeMicrophone.Kind): AutoMovieArchetype =>
            requireArchetypeFixture(AutoMovieArchetypeMicrophone.create({ kind })),
        ),
      }),
    "ride-trolley": (): IArchetypeCaptureSubject => createMovingArchetypeCaptureSubject(
      "trolley",
      readArchetypeOperation(AutoMovieArchetypeRide.along(
        requireArchetypeFixture(AutoMovieArchetypeCart.create({ kind: "trolley" })),
        {
          ...archetypeCaptureTrajectory,
          cruise: 1.3,
        },
      )),
    ),
    ...gaits,
  };
}
