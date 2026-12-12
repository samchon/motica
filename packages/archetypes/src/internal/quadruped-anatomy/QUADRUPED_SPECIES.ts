import type { AutoMovieArchetypeQuadruped } from "../../animals/AutoMovieArchetypeQuadruped";
import { EQUINE_GAIT_TABLE } from "../equine-animation-data/EQUINE_GAIT_TABLE";
import { EquineHeaded } from "../equine-body-placement/EquineHeaded";
import { EquineNodding } from "../equine-body-placement/EquineNodding";
import { EquineQuartered } from "../equine-body-placement/EquineQuartered";
import { idsAnnularFitting } from "../equine-equipment/idsAnnularFitting";
import { CAMEL_GAIT_TABLE } from "../quadruped-gait/CAMEL_GAIT_TABLE";
import { CAT_GAIT_TABLE } from "../quadruped-gait/CAT_GAIT_TABLE";
import { DEER_GAIT_TABLE } from "../quadruped-gait/DEER_GAIT_TABLE";
import { DOG_GAIT_TABLE } from "../quadruped-gait/DOG_GAIT_TABLE";
import { OX_GAIT_TABLE } from "../quadruped-gait/OX_GAIT_TABLE";
import { DONKEY_ARCHETYPE } from "./DONKEY_ARCHETYPE";
import { HORSE_PROFILE } from "./HORSE_PROFILE";
import { HORSE_STANCE } from "./HORSE_STANCE";
import { MULE_RECIPE_ARCHETYPE } from "./MULE_RECIPE_ARCHETYPE";
import { PONY_RECIPE_ARCHETYPE } from "./PONY_RECIPE_ARCHETYPE";
import { buildCamelBody } from "./buildCamelBody";
import { buildCatBody } from "./buildCatBody";
import { buildDeerBody } from "./buildDeerBody";
import { buildDogBody } from "./buildDogBody";
import { buildOxBody } from "./buildOxBody";

/**
 * Each kind's species. Every equid stands at the horse's angles
 * (`createHorse.STANCE`; no pony's, donkey's or mule's were found) and rides
 * the horse's measured gaits, `AutoMovieArchetypeEquineGait.TABLE`, scaled to
 * its height by dynamic similarity, which Bullimore and Burn 2006 (J Exp Biol
 * 209:455, abstract) found to hold across trotting horses of 86 to 714 kg:
 * relative stride length and duty factor at equal Froude number were not
 * related to body mass. For the donkey and the mule the table is provisional:
 * no study gives their duty factors, limb phases or transitions (the searches
 * are in the sources record). Every equid nods the equid head-carried
 * vocabulary, `EquineNodding`, all of it on the head but the neck
 * (`EquineHeaded`).
 */
export const QUADRUPED_SPECIES: Readonly<
  Record<
    AutoMovieArchetypeQuadruped.Kind,
    AutoMovieArchetypeQuadruped.ISpecies
  >
> = {
  horse: {
    archetype: HORSE_PROFILE.archetype,
    stance: HORSE_STANCE,
    table: EQUINE_GAIT_TABLE,
    foot: "hoof",
    nodding: EquineNodding,
    headed: EquineHeaded,
    quartered: EquineQuartered,
    noddingContacts: [],
  },
  pony: {
    archetype: PONY_RECIPE_ARCHETYPE,
    stance: HORSE_STANCE,
    table: EQUINE_GAIT_TABLE,
    foot: "hoof",
    nodding: EquineNodding,
    headed: EquineHeaded,
    quartered: EquineQuartered,
    noddingContacts: [],
  },
  donkey: {
    archetype: DONKEY_ARCHETYPE,
    stance: HORSE_STANCE,
    table: EQUINE_GAIT_TABLE,
    foot: "hoof",
    nodding: EquineNodding,
    headed: EquineHeaded,
    quartered: EquineQuartered,
    noddingContacts: [],
  },
  mule: {
    archetype: MULE_RECIPE_ARCHETYPE,
    stance: HORSE_STANCE,
    table: EQUINE_GAIT_TABLE,
    foot: "hoof",
    nodding: EquineNodding,
    headed: EquineHeaded,
    quartered: EquineQuartered,
    noddingContacts: [],
  },
  dog: {
    archetype: "dog",

    // The pet cohort's stance; each built dog publishes its own cohort's.
    stance: buildDogBody("pet").stance,
    table: DOG_GAIT_TABLE,
    foot: "paw",
    nodding: ["neck", "head", ...idsAnnularFitting("collar"), "lead"],
    noddingContacts: ["lead"],
  },
  cat: {
    archetype: "cat",
    stance: buildCatBody().stance,
    table: CAT_GAIT_TABLE,
    foot: "paw",
    nodding: ["neck", "head"],
  },
  ox: {
    archetype: "ox",
    stance: buildOxBody().stance,
    table: OX_GAIT_TABLE,
    foot: "hoof",
    nodding: [
      "neck",
      "head",
      "leftHorn",
      "rightHorn",
      ...idsAnnularFitting("collar"),
      "lead",
      "yoke-beam",
      "yoke-bearing",
      "yoke-bearing-link",
      "yoke-hitch-link",
      "yoke-hitch-base",
      "yoke-hitch-upright--1",
      "yoke-hitch-upright-1",
    ],
    headed: ["leftHorn", "rightHorn"],
    // The lead and the yoke's hitch nod with the neck; the roper's head and horns targets ride the head itself; the heel target between the hocks keeps trunk carriage.
    noddingContacts: ["lead", "hitch", "head", "horns"],
    headedContacts: ["head", "horns"],
  },
  camel: {
    archetype: "camel",
    stance: buildCamelBody().stance,
    table: CAMEL_GAIT_TABLE,
    foot: "paw",
    nodding: ["neck", "head", ...idsAnnularFitting("collar"), "lead"],
    noddingContacts: ["lead"],
  },
  deer: {
    archetype: "deer",
    stance: buildDeerBody().stance,
    table: DEER_GAIT_TABLE,
    foot: "hoof",
    nodding: [
      "neck",
      "head",
      "leftAntler",
      "rightAntler",
      "leftAntlerTine1",
      "leftAntlerTine2",
      "rightAntlerTine1",
      "rightAntlerTine2",
      ...idsAnnularFitting("collar"),
      "lead",
    ],
    headed: [
      "leftAntler",
      "rightAntler",
      "leftAntlerTine1",
      "leftAntlerTine2",
      "rightAntlerTine1",
      "rightAntlerTine2",
    ],
    noddingContacts: ["lead"],
  },
};
