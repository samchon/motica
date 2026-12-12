import type { AutoMovieArchetypeEquineStanceCue } from "../../animals/AutoMovieArchetypeEquineStanceCue";
import type { IEquineBodyPosePrepared } from "../equine-body-placement/IEquineBodyPosePrepared";
import type { IEquineStanceRowsPlan } from "./IEquineStanceRowsPlan";
import type { IEquineStanceRowsState } from "./IEquineStanceRowsState";

/*
 * The stance responses that travel, repeat or brace (`EquineStanceRows`): a
 * spin on the haunches, a run of crow hops and a set back against a rope. A
 * spin turns the whole horse about the middle of its hind hooves in increments,
 * each hoof stepping around in turn after the weight is on the other three, as
 * a step aside steps sideways; a run of crow hops repeats a small buck, each
 * hop leaving the forehand planted and the hindquarters lifted and set down
 * again. Both end where they finish: a spin facing its new heading, crow hops
 * standing as they began.
 */
/**
 * Plans the buck repeated by a crow hop.
 */
export type EquineStanceMovesPlanner = <Id extends string, D extends string>(
  body: IEquineBodyPosePrepared<Id, D>,
  start: IEquineStanceRowsState,
  cue: AutoMovieArchetypeEquineStanceCue.IBuck,
) => IEquineStanceRowsPlan;
