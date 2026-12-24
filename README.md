# LotTrace — a pinned lot-lineage review, not a stock search

A synthetic stockroom mixes 600 g from lot A with 400 g from B, produces two output lots, transforms one again, and ships some material. When A becomes suspect, a search for A in the current balance alone misses every descendant and the outbound shipment. **LotTrace** combines an original six-rule Knolo Knowledge Image with an offline mass-conserving calculator that gives conservative review scope, separates current stock from already dispatched quantities, and refuses to produce an apparently safe partial result if the ledger is inconsistent.

## 30-second reviewer lab

Open or download [review.html](review.html). It is a self-contained file with the original calculator and a synthetic fixture, no account or network. Start with A, switch to intermediate X and unrelated C, then select **Break mass balance**. You should see:

| Selected suspect | Held for review | Dispatch review |
|---|---:|---:|
| A (root source) | 1,340 g across A, X, Y, Z | 200 g to OUT-7 |
| X (intermediate) | 440 g across X, Z | none |
| C (independent) | 300 g C | 200 g to OUT-9 |
| Broken mass balance | HOLD, no partial plan | withheld |

The audit identity in the valid example is 2,500 = 1,940 remaining + 400 dispatched + 160 waste. Both mixed outputs are potentially affected if a participating source is suspect; no proportion of contamination is inferred. The demo's controls are tested in a Node VM with a minimal DOM fixture. Actual browser rendering is a separate check; do not treat the VM as desktop/mobile visual QA.

## Reproduce

**Full source:** [lottrace-source.zip](lottrace-source.zip) contains all code, six skill source cards, example inputs, test fixtures, exact export and receipts, lockfile, verification scripts and workflow configuration. Download and extract it to a fresh directory before running the commands below. The root files are a convenience preview; the archive preserves the complete directory structure.

Node 22+ and Python 3.9+; actual tests run on Linux, Node 24.24.0. The recipe uses published Knolo package versions from [challenge #294](https://github.com/HiveForensics-AI/knolo-core/issues/294).

```sh
npm ci --ignore-scripts --no-audit --no-fund
node --test lottrace.test.mjs review/interactions.test.mjs
node cli.mjs examples/demo.json
node review/build.mjs --check
python verify_saved.py
python verify_pack.py rebuilt-proof
```

The independent engine tests include 9 focused suites (16 invalid-input variants plus multiple lineage/union/overflow/stock-dispatch scenarios) and 3,025 enumerated valid mix/transform/shipment cases independently checked against arithmetic formulas. The interactive test executes the exact embedded script and triggers all four controls; a build check confirms it matches the source. The generated HTML is optional, not the knowledge-receipt mechanism.

## Knowledge image and receipts

Six original synthetic rules in `skills/`: integer mass unit, conservation, conservative lineage, dispatch separation, fail-closed validation, scope of evidence. The verification harness isolates its home directory, builds and exports only the skill scope with Apache-2.0, then mounts the copied image without publisher source roots through real `@knolo/mcp`. It runs six targeted searches, exports redacted portable receipts, verifies and cites each through the actual CLI, checks that a nonsense query returns no hit, and confirms a deliberately corrupted image fails verification. `fresh-proof/` contains the original image, pin, all receipts and exact output.

```sh
node_modules/.bin/knolo receipt verify fresh-proof/lineage.receipt.json --pack fresh-proof/skills.v5
node_modules/.bin/knolo receipt cite fresh-proof/lineage.receipt.json --pack fresh-proof/skills.v5
```

The pin is in [pin.json](pin.json); detailed verify/cite output is in [verification.json](verification.json). The receipt replay checks prove the integrity and retrieval of a specified rule, not that the rule is sufficient for a production recall.

## Input contract and limitations

`unit: "g"`, `lots`: unique string IDs and positive safe-integer grams, `events`: ordered unique IDs; a `transform` consumes explicitly identified amounts, emits globally new lot IDs, and declares waste; a `ship` consumes a lot and records a destination reference; a `discard` consumes known waste. `suspects` lists one or more known lot IDs, including intermediate lots. Every modeled event must be valid. Unknown data, inconsistent mass, duplicated events or invalid quantities fail closed with an event reference and no output plan. Additional fields are not interpreted. Material lineage is a conservative union (not a measurement of contamination). Shipment review includes already-dispatched impacted material only, not unsent inventory. No time-window/returns, actual units conversion, physical-location data or legal compliance model. This is not a production inventory system or authoritative safety advice. Verify source records, actual policies and human authority before any real action.

The sample is fictional and independent of proprietary data. No private inventory, personal identifiers, memory, transcripts, customer details, or secrets. The lightweight verification harness is adapted from our earlier Apache-2.0 Replay Guard example; the rules, engine, fixtures, tests and use case are new and distinct. Built and tested with disclosed ChatGPT assistance; the account owner is the entrant. License: [Apache-2.0](LICENSE).
