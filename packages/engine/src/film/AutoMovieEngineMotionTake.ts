import {
  IAutoMovieSequenceEntry,
  type IAutoMovieConstraintError,
  type IAutoMovieMotionTake,
  type IAutoMovieMotionTakeAnchor,
  type IAutoMoviePlaybackEntry,
  type IAutoMoviePreparePlaybackTimeline,
  type IAutoMovieResult,
  type IAutoMovieSequence,
} from "@automovie/interface";

import { exactPlaybackHardCut } from "../internal/film-shared/exactPlaybackHardCut";
import { playbackSampleAt } from "../internal/film-shared/playbackSampleAt";
import type { IMotionTakeAnchorSelection } from "../internal/motion-take/IMotionTakeAnchorSelection";
import type { IRederivedMotionTake } from "../internal/motion-take/IRederivedMotionTake";
import { equal } from "../internal/motion-take/equal";
import { file } from "../internal/motion-take/file";
import { identifier } from "../internal/motion-take/identifier";
import { invalid } from "../internal/motion-take/invalid";
import { ledger } from "../internal/motion-take/ledger";
import { object } from "../internal/motion-take/object";
import { properties } from "../internal/motion-take/properties";
import { provider } from "../internal/motion-take/provider";
import { refuseMotionTakeAnchor } from "../internal/motion-take/refuseMotionTakeAnchor";
import { seconds } from "../internal/motion-take/seconds";
import { seed } from "../internal/motion-take/seed";
import { uniqueRows } from "../internal/motion-take/uniqueRows";
import { AutoMovieEnginePlayback } from "./AutoMovieEnginePlayback";

/** Admit, anchor and verify saved motion takes. */
export namespace AutoMovieEngineMotionTake {
  /**
   * Admit a parsed motion-take artifact before the host binds any saved
   * references.
   *
   * Accepts authored version 1 only. Checks exact record fields, unpadded
   * paths, lowercase SHA-256 digests, unique ledger keys, and nonnegative
   * clocks. The source module must appear in the file ledger and at least one
   * versioned provider must be named. Throws a path-specific diagnostic for a
   * malformed record or an unsupported version or replay mode. The result
   * borrows the parsed data; hosts independently rederive its facts before
   * replay.
   */
  export function admitMotionTake(input: unknown): IAutoMovieMotionTake {
    const take: Record<string, unknown> = object(input, "$take");
    if (take.version !== 1)
      throw new Error("take-version: expected version 1 at $take.version");
    if (take.replay !== "authored")
      throw new Error("take-replay: version 1 supports authored replay");

    properties(take, "$take", [
      "version",
      "production",
      "take",
      "source",
      "replay",
      "anchor",
      "provenance",
      ...(Object.hasOwn(take, "parent") ? ["parent"] : []),
    ]);
    identifier(take.production, "$take.production");
    identifier(take.take, "$take.take");
    const source: Record<string, unknown> = object(take.source, "$take.source");
    properties(source, "$take.source", ["module", "export"]);
    const modulePath: string = identifier(source.module, "$take.source.module");
    identifier(source.export, "$take.source.export");

    const anchor: Record<string, unknown> = object(take.anchor, "$take.anchor");
    properties(anchor, "$take.anchor", [
      "sequence",
      "entry",
      "shot",
      "outputSeconds",
      "sourceSeconds",
      "side",
    ]);
    identifier(anchor.sequence, "$take.anchor.sequence");
    identifier(anchor.shot, "$take.anchor.shot");
    if ((anchor.entry as number) < 0)
      invalid("$take.anchor.entry", "expected a nonnegative safe integer");
    seconds(anchor.outputSeconds, "$take.anchor.outputSeconds");
    seconds(anchor.sourceSeconds, "$take.anchor.sourceSeconds");
    if (anchor.side !== "before" && anchor.side !== "after")
      invalid("$take.anchor.side", 'expected "before" or "after"');

    const ledger: Record<string, unknown> = object(
      take.provenance,
      "$take.provenance",
    );
    properties(ledger, "$take.provenance", ["files", "providers", "seeds"]);
    const paths: Set<string> = uniqueRows(
      ledger.files,
      "$take.provenance.files",
      file,
    );
    if (!paths.has(modulePath))
      invalid("$take.source.module", "missing from provenance files");
    const providers: Set<string> = uniqueRows(
      ledger.providers,
      "$take.provenance.providers",
      provider,
    );
    if (providers.size === 0)
      invalid("$take.provenance.providers", "expected at least one provider");
    uniqueRows(ledger.seeds, "$take.provenance.seeds", seed);
    if (Object.hasOwn(take, "parent")) file(take.parent, "$take.parent");
    return input as IAutoMovieMotionTake;
  }

  /**
   * Resolve a saved take's source occurrence against an already prepared,
   * admitted cut.
   *
   * Output seconds must be in `[0, runtime]`. `after` is the default. `before`
   * is valid at a hard cut or the sequence end; `after` at sequence end and
   * `before` at sequence start are refused. Outgoing selection skips
   * occurrences whose starts coincide with the boundary because they occupy no
   * output time before it. An overlap requires the explicit incoming or
   * outgoing entry. At a selected outgoing endpoint, use the source's exact
   * trim end if present, otherwise its numeric trim or shot end.
   */
  export function resolveMotionTakeAnchor(
    sequence: IAutoMovieSequence,
    prepared: IAutoMoviePreparePlaybackTimeline.IResult,
    selection: IMotionTakeAnchorSelection,
  ): IAutoMovieResult<IAutoMovieMotionTakeAnchor, IAutoMovieConstraintError, null> {
    const seconds: number = selection.outputSeconds;
    const side: IAutoMovieMotionTakeAnchor["side"] = selection.side ?? "after";
    const { entries, runtime } = prepared.timeline;
    if (seconds < 0 || seconds > runtime)
      return refuseMotionTakeAnchor("outputSeconds", seconds, seconds,
        "take-time: outputSeconds must lie within the edited sequence",
        "Output seconds between the start and end of this edit.",
        "Choose a time within the edited sequence.", { kind: "range", minimum: 0, maximum: runtime, unit: "s" });
    if (side !== "before" && side !== "after")
      return refuseMotionTakeAnchor("side", side, seconds, 'take-side: side must be "before" or "after"',
        "The incoming or outgoing side of the selected output instant.",
        "Choose before or after.", { kind: "alternatives", values: ["before", "after"] });

    const live: IAutoMoviePlaybackEntry = AutoMovieEnginePlayback.playbackEntryAt(
      entries,
      seconds,
    );
    const transition: IAutoMovieSequenceEntry["transition"] =
      sequence.shots[live.entry]!.transition;
    const previous: IAutoMoviePlaybackEntry | undefined = entries[live.entry - 1];
    const atEnd: boolean = seconds === runtime;
    const hardCut: boolean =
      previous !== undefined && seconds === live.start && transition === null;
    const overlap: boolean =
      transition !== null && seconds - live.start < transition.duration;
    let chosen: IAutoMoviePlaybackEntry = live;
    if (side === "before") {
      if (seconds === 0 || (!atEnd && !hardCut))
        return refuseMotionTakeAnchor("side", side, seconds,
          'take-side: "before" requires a hard cut or sequence end',
          "An outgoing side at a hard cut or the end of the edited sequence.",
          "Use after here or select a hard cut or the sequence end.", { kind: "alternatives", values: ["after"] });
      chosen = AutoMovieEnginePlayback.playbackEntryAt(entries, seconds, false);
    } else if (atEnd)
      return refuseMotionTakeAnchor("side", side, seconds, 'take-side: use "before" at the sequence end',
        "The outgoing side at the final instant.", "Select before at the sequence end.", { kind: "alternatives", values: ["before"] });
    else if (overlap) {
      if (selection.entry === undefined)
        return refuseMotionTakeAnchor("entry", null, seconds,
          `take-overlap: choose source entry ${previous!.entry} or ${live.entry}`,
          "An explicit outgoing or incoming entry in the transition overlap.",
          "Choose the intended source occurrence to anchor.", { kind: "alternatives", values: [String(previous!.entry), String(live.entry)] });
      if (selection.entry === previous!.entry) chosen = previous!;
    }
    if (selection.entry !== undefined && selection.entry !== chosen.entry)
      return refuseMotionTakeAnchor("entry", selection.entry, seconds,
        `take-entry: entry ${selection.entry} does not own this instant`,
        "An entry that occupies the selected output second and side.", "Select the owning occurrence for this instant.",
        { kind: "alternatives", values: overlap && side === "after" ? [String(previous!.entry), String(live.entry)] : [String(chosen.entry)] });

    const source: IAutoMovieSequenceEntry = sequence.shots[chosen.entry]!;
    let sourceSeconds: number;
    if (side === "before") {
      const sourceEnd: number =
        source.exactSourceEnd ??
        chosen.offset +
          (source.trim?.duration ??
            prepared.shotById.get(chosen.shot)!.shot.duration);
      sourceSeconds =
        !atEnd && chosen.entry + 1 === live.entry
          ? (exactPlaybackHardCut(sequence, chosen, live, sourceEnd) ?? sourceEnd)
          : sourceEnd;
    } else
      sourceSeconds = playbackSampleAt(sequence, entries, chosen, seconds).time;
    return {
      success: true,
      value: { sequence: sequence.id, entry: chosen.entry, shot: chosen.shot, outputSeconds: seconds, sourceSeconds, side },
    };
  }

  /**
   * Verify a saved version 1 take against independently reconstructed
   * production facts.
   *
   * Pass production identity, source, parent and freshly measured provenance
   * before rebuilding motion. When an admitted cut has been prepared, pass its
   * rederived anchor too. The ledger order is immaterial. A difference throws a
   * diagnostic identifying the changed field or ledger key.
   */
  export function verifyMotionTake(
    take: IAutoMovieMotionTake,
    current: IRederivedMotionTake,
  ): void {
    equal("production", take.production, current.production);
    equal("take", take.take, current.take);
    equal("source.module", take.source.module, current.source.module);
    equal("source.export", take.source.export, current.source.export);
    equal("parent.path", take.parent?.path, current.parent?.path);
    equal("parent.sha256", take.parent?.sha256, current.parent?.sha256);

    ledger(
      "files",
      take.provenance.files,
      current.provenance.files,
      "path",
      "sha256",
    );
    ledger(
      "providers",
      take.provenance.providers,
      current.provenance.providers,
      "id",
      "version",
    );
    ledger(
      "seeds",
      take.provenance.seeds,
      current.provenance.seeds,
      "id",
      "value",
    );

    if (current.anchor !== undefined) {
      const fields: readonly (keyof IAutoMovieMotionTakeAnchor)[] = [
        "sequence",
        "entry",
        "shot",
        "outputSeconds",
        "sourceSeconds",
        "side",
      ];
      for (const field of fields)
        if (take.anchor[field] !== current.anchor[field])
          throw new Error(`take-anchor: anchor.${field} changed since save`);
    }
  }
}
