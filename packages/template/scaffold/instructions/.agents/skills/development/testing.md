# Testing

Test the production logic the change adds or affects under the [testing checklist](../contracts/development/testing.md). Keep isolated logic checks fast.

- Check scripted outcomes across seeds, and state hashes across repeated runs.
- Test a rule or table on its own input domain.
- Test geometry operators on made inputs under [construction](../3d-modeling/crafting/construction.md#tests).
- Check authored data with the installed validators.

## Motion checks

Use fast tests for deterministic invariants: refusal and timing legality, custody and contact continuity, reach, clearance and camera coverage. Give unit tests of a custom action or row a stored or synthetic prepared body. Assert its timing, contacts and outcome under the testing checklist. Test the production's choices with the installed vocabulary.

Passing tests and Evidence checks never prove visual quality, practiced realism or readable staging, because numeric assertions do not show silhouette, framing or natural timing. Inspect those firsthand on captured frames, and continuous playback where available, in the commissioned scene or its catalog case.

## Real code

Exercise real code at the boundary named in the test. Keep internals intact. Use recordings as inputs only where the boundary accepts them.

Judge visible results from the played case. Record media inspection and user observations in the acceptance record.

## Files and runs

Write each case as an exported `test_*` function in a `test_*.ts` file under `test/features/`. Assert with `TestValidator` from `@nestia/e2e`. Keep helpers in other files, such as under `test/helpers/`.

Run `pnpm test`, or select files by name with `pnpm test --include <term>` or `--exclude <term>`. A run with no matched case fails, as does an import or test failure. Report the executed cases and totals.

## Type checking

Run at most one `ttsc --watch` (`pnpm run watch`) per repository or workspace, and start it only when none is running. Inside a workspace, run `pnpm run watch` from the workspace root rather than starting separate watches inside member productions.

## Finishing a change

Finish source work with the production's lint, Evidence and test commands.

Verify preserved and changed behavior in its actual consumer. Inspect the affected stills when a change alters a picture.
