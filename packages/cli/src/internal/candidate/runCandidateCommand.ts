import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import type { AutoMovieCliCandidate } from "../../candidate/AutoMovieCliCandidate";
import type { IAutoMovieCliCandidateChange } from "../../candidate/IAutoMovieCliCandidateChange";
import type { IAutoMovieCliCandidateRecord } from "../../candidate/IAutoMovieCliCandidateRecord";
import { parseJsonFile } from "../file/parseJsonFile";
import { readErrorCode } from "../file/readErrorCode";
import type { ICandidateCommand } from "./ICandidateCommand";
import { rateCandidates } from "./rateCandidates";
import { readCandidateCommand } from "./readCandidateCommand";
import { readCandidateFile } from "./readCandidateFile";
import { readCandidateOutcome } from "./readCandidateOutcome";
import { updateCandidateRecord } from "./updateCandidateRecord";

export async function runCandidateCommand(
  props: AutoMovieCliCandidate.IRunProps,
): Promise<string> {
  const root: string = path.resolve(props.root);
  const command: ICandidateCommand = readCandidateCommand(
    props.args,
    props.now ?? new Date().toISOString(),
  );
  if (command.type === "rate") {
    const records: IAutoMovieCliCandidateRecord[] = await Promise.all(
      command.records.map(
        async (file: string): Promise<IAutoMovieCliCandidateRecord> =>
          parseJsonFile(
            await readFile(path.resolve(root, file), "utf8"),
            file,
          ) as IAutoMovieCliCandidateRecord,
      ),
    );
    return JSON.stringify(rateCandidates(records), null, 2);
  }
  const file: string = path.join(
    root,
    "docs",
    "acceptance",
    `${command.output}.candidate.json`,
  );
  const change: IAutoMovieCliCandidateChange =
    command.type === "change"
      ? command.change
      : {
          type: "present",
          candidate: {
            ...(await readCandidateFile(root, command.output, command.source)),
            presentedAt: command.at,
            observed: command.observed,
            decision: command.decision,
            unresolved: command.unresolved,
            cost: command.cost,
          },
        };
  const record: IAutoMovieCliCandidateRecord = updateCandidateRecord(
    command.output,
    await readRecord(file),
    change,
  );
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(record, null, 2)}\n`);
  return JSON.stringify({
    record: path.relative(root, file).split(path.sep).join("/"),
    outcome: readCandidateOutcome(record),
  });
}

/** A missing file is the state before intake. */
async function readRecord(
  file: string,
): Promise<IAutoMovieCliCandidateRecord | null> {
  let text: string;
  try {
    text = await readFile(file, "utf8");
  } catch (error) {
    if (readErrorCode(error) === "ENOENT") return null;
    throw error;
  }
  return parseJsonFile(text, file) as IAutoMovieCliCandidateRecord;
}
