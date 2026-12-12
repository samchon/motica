# Testing

Judge each test at the entry the runner discovers, including cases registered by a shared harness.

## Behavioral verification

<!-- @reference The production test command, `automovie test` (`AutoMovieCliTest.run`), and the installed motion templates' documented conditions. -->

What behavior does the discovered check verify, and what does it need to run?

Use the smallest typed in-memory fixture for a unit test. Test a composition's own decisions with prepared inputs and exercise its parts directly. Identify the discovered entry and who supplies its cases.

For a custom action or row, assert the relevant timing, contacts, limits and outcomes on the played result. Check replay and seeking when they belong to the behavior. For a system check, identify the installed package or host boundary it exercises.

## Independent expectations

Would the expected results distinguish correct behavior from a plausible defect?

Derive expectations from a specification, closed form, physical requirement or the study, record or screenplay fact the module realizes. Do not assert the tested implementation's own authored values or helper outputs as expectations, because checking code against its own choices hides real defects. Explain the basis and limits of the expectation. Bound numerical error independently of observed output.

Choose cases that separate positive results, adjacent boundaries and refusals. At a boundary that accepts external inputs, include malformed values the boundary handles. For a row or law, vary bodies, partners and props where they affect the result. Keep every defect-catching assertion when reducing the test's cost.
