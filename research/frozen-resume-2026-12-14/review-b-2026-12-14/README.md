# Independent B review — preservation handoff

**PARTIAL INDEPENDENT REVIEW / FULL B NOT ACCEPTED / C NOT RUN.**

This directory preserves the supplied 2026-12-14 review, not an implementation update or a new review run. Candidate reference: `0fd76162d7f118dfe651b137e485a53d626c2028`. No strategy/source fixes, permanent tests, dataset restoration, exchange/API/proxy access, C, deployment or merge are included.

## Read first

1. `REVIEW-B-RU.md` — final main review and limitations.
2. `ADAPTER-ACCOUNTING-REVIEW.md` — narrow review, including static-only findings.
3. `NEXT-RU.md` — historical handoff; its old budget/stop statements are not a current balance or permission to resume.
4. `candidate-inventory.json` — identities of 60 candidate files, NOT those files themselves.
5. `review-artifacts-manifest.json` — identities of the 11 archived evidence files other than the manifest itself.

`CHECKPOINT.md` is an earlier historical checkpoint. Its REVIEW IN PROGRESS wording is superseded by the final verdict above. Original documents are preserved byte-for-byte; historical commands and permissions are not authorization to execute them now.

## Complete original evidence bundle

`WAVE-B-independent-review-partial-2026-12-14.zip`

- Bytes: **52477**
- SHA256: `428d256efe6216c1b0bba50f6bf45c4db2ba09056514e639a72ea3975d7e92b8`
- 12 regular UTF-8 text entries under `review-b-2026-12-14/`; no traversal paths, duplicate entries or symlinks; ZIP CRC checks passed.
- All 11 entries listed by the supplied manifest match their recorded byte counts and SHA256. The manifest excludes itself; its SHA256 is `4b2b8b74b7cee5174780360750007a9578a7f2573a3ab824cc0bb2131bcf146c`.
- Standalone supplied NEXT/REVIEW documents exactly match the archived copies.

Six original documents/inventories are extracted here for reading. The remaining original evidence stays inside the unchanged ZIP: three TAP logs, `review-probes.json`, `review-probes.mjs` and `adapter-accounting-probes.mjs`. The last script is **UNEXECUTED**; its assertions are not execution evidence. The scripts are review reproductions, not candidate implementation or approved permanent tests. No runnable source is installed into the repository implementation/test directories by this preservation.

The review ZIP is NOT `WAVE-B-emergency-2026-12-14.zip` and cannot restore the reviewed candidate. The inventory describes 58 emergency files plus two unchanged cycle-0732 documents; no real dataset archive is present. Those original candidate bytes were not available to this preservation audit. Do not substitute the current repository tree for missing emergency bytes. The supplied report identifies the original emergency archive SHA256 as `7a2aa335b9188727aaafc13b1c61dd1412b2c6e826a00dac85627d320952240a`; that archive hash has not been independently rechecked in this preservation session.

## Boundaries of this preservation check

Only archive structure, recorded hashes, inventory scope and content screening were checked now. No candidate tests or probes were executed. No acceptance conclusions were upgraded. Pattern screening of every archived text entry found no credential assignments, authenticated URLs, common provider tokens, private keys or bearer tokens; document and probe source review found no credentials. This is a bounded content check, not a guarantee against every possible secret format.

For candidate reproduction, obtain the original emergency archive and verify all 58 inventory files. The two cycle-0732 documents must match the inventory at the pinned candidate commit. Original local-checkpoint package names/locations are not specified by this supplied inventory; no such package was located in the accessible files/history. A historical reconciliation document is referenced by the supplied review but was not provided. None of those missing sources blocks preserving this review bundle; they do block treating it as a restored runnable candidate.
