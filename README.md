# iin-bin

Validate and parse Kazakhstan **IIN** (Individual Identification Number) and **BIN** (Business Identification Number) — the 12-digit identifiers used for individuals and legal entities in Kazakhstan.

[What is IIN/BIN?](https://ru.wikipedia.org/wiki/%D0%98%D0%BD%D0%B4%D0%B8%D0%B2%D0%B8%D0%B4%D1%83%D0%B0%D0%BB%D1%8C%D0%BD%D1%8B%D0%B9_%D0%B8%D0%B4%D0%B5%D0%BD%D1%82%D0%B8%D1%84%D0%B8%D0%BA%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%BD%D1%8B%D0%B9_%D0%BD%D0%BE%D0%BC%D0%B5%D1%80)

## Features

- Full checksum validation (two-stage mod-11 algorithm)
- Automatic IIN vs BIN detection
- **IIN**: detects foreign-citizen IINs; extracts gender, birth date, registration number
- **BIN**: extracts registration year/month, legal entity type, structural attribute
- TypeScript-first with full type definitions
- Zero dependencies
- ESM and CommonJS support

## Install

```bash
npm install iin-bin
```

## Usage

### Parse (with validation)

```ts
import { parse } from "iin-bin";

const result = parse("780421334966");

if (result.type === "IIN") {
  result.kind; // "encoded" | "foreign" | "undocumented"
  result.registrationNumber; // "3496"

  if (result.kind === "encoded") {
    result.gender; // "male"
    result.birth; // { year: 1978, month: 4, day: 21 } — or null if the encoded date does not exist
  }
}

parse("850315010007");
// { value: "850315010007", type: "IIN", kind: "foreign", registrationNumber: "1000" }

const bin = parse("141240011786");

if (bin.type === "BIN") {
  bin.registration; // { shortYear: 14, month: 12 } — or null if the encoded month is not 1–12
  bin.legalEntityType; // "resident"
  bin.legalEntityAttribute; // "head-office"
}
```

### Validate without throwing

```ts
import { isValid, validate } from "iin-bin";

isValid("780421334966"); // true
isValid("930517400001"); // false (checksum)

const error = validate("123");
if (error) {
  error.code; // "INVALID_LENGTH"
  error.message; // "Expected 12 digits, got 3"
}
```

## What is validated — and what isn't

An IIN/BIN is **valid** when it has 12 digits and passes the mod-11 checksum. That is the only check.

The decoded IIN fields (gender, birth date) are **informational only**. Since government decree №853 (26.08.2013) the IIN digits are not required to match the holder's real data, and a mismatch is not an error ([source](https://ru.wikipedia.org/wiki/%D0%98%D0%BD%D0%B4%D0%B8%D0%B2%D0%B8%D0%B4%D1%83%D0%B0%D0%BB%D1%8C%D0%BD%D1%8B%D0%B9_%D0%B8%D0%B4%D0%B5%D0%BD%D1%82%D0%B8%D1%84%D0%B8%D0%BA%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%BD%D1%8B%D0%B9_%D0%BD%D0%BE%D0%BC%D0%B5%D1%80), quoting the Ministries of Justice and Internal Affairs). So:

- IINs with a non-existent encoded date (e.g. month 13) are valid; their `birth` is `null`.
- IINs of foreign citizens (7th digit `0`) are valid and carry no gender or birth date.
- IINs with an undocumented 7th digit (`7`–`9`) are valid, with `kind: "undocumented"`.
- BINs with an encoded month outside 1–12 are valid; their `registration` is `null`. The registration year is only two digits (`shortYear`), because the century isn't encoded.

Don't use the decoded fields to check someone's identity.

`000000000000` is valid too: it passes the checksum and reads as a foreign IIN. If you need to reject placeholder input, do it in your app.

IIN vs BIN is decided by the 5th digit (`0`–`3` → IIN, `4`–`9` → BIN). That digit is also the tens digit of the IIN's encoded day, so an IIN encoding day 40 or later is reported as a BIN.

| 7th digit | `kind`           | Decoded fields                          |
| --------- | ---------------- | --------------------------------------- |
| 1–6       | `"encoded"`      | gender, birth date (century from digit) |
| 0         | `"foreign"`      | —                                       |
| 7–9       | `"undocumented"` | —                                       |

## API

### `parse(value: string): ParseResult`

Parses and validates a 12-digit IIN or BIN string. Throws `IINBINError` if invalid.

Returns `IINData` or `BINData` depending on the detected type.

### `isValid(value: string): boolean`

Returns `true` if the value is a valid IIN or BIN, `false` otherwise.

### `validate(value: string): IINBINError | null`

Returns `null` if valid, or an `IINBINError` with a descriptive `code` and `message`.

### Error codes

| Code                 | Description                         |
| -------------------- | ----------------------------------- |
| `INVALID_TYPE`       | Value is not a string (plain JS)    |
| `INVALID_LENGTH`     | Not exactly 12 characters           |
| `INVALID_CHARACTERS` | Contains non-digit characters       |
| `INVALID_CHECKSUM`   | Fails control number verification   |

The union is exported as `IINBINErrorCode`. `isValid` and `validate` only catch `IINBINError`; anything else is a bug and is rethrown.

### Types

All result fields are `readonly`. Union values (`IINKind`, `LegalEntityType`, `LegalEntityAttribute`, `IINBINErrorCode`) may gain members in minor releases, so keep a `default` branch when switching on them. Exported types: `ParseResult`, `IINData`, `EncodedIINData`, `UnencodedIINData`, `Birth`, `BINData`, `BINRegistration`, `IINKind`, `Gender`, `LegalEntityType`, `LegalEntityAttribute`, `IdType`, `IINBINErrorCode`.

```ts
type IINData = EncodedIINData | UnencodedIINData;

type EncodedIINData = {
  readonly value: string;
  readonly type: "IIN";
  readonly kind: "encoded";
  readonly gender: "male" | "female";
  readonly birth: Birth | null; // null when the encoded date does not exist
  readonly registrationNumber: string;
};

// Need a Date? new Date(Date.UTC(year, month - 1, day))
type Birth = {
  readonly year: number;
  readonly month: number; // 1–12
  readonly day: number;
};

type UnencodedIINData = {
  readonly value: string;
  readonly type: "IIN";
  readonly kind: "foreign" | "undocumented";
  readonly registrationNumber: string;
};

type BINData = {
  readonly value: string;
  readonly type: "BIN";
  readonly registration: BINRegistration | null; // null when the encoded month is not 1–12
  readonly legalEntityType:
    | "resident"
    | "non-resident"
    | "individual-entrepreneur"
    | "reserved";
  readonly legalEntityAttribute:
    | "head-office"
    | "branch-office"
    | "representative-office"
    | "isolated-structural-unit"
    | "peasant-farming"
    | null;
};

type BINRegistration = {
  readonly shortYear: number; // last two digits, e.g. 14; the century is not encoded
  readonly month: number; // 1–12
};
```

## Migrating from 3.x to 4.0

4.0 changes only the shape of parse results; what counts as valid is unchanged.

| 3.x                                                    | 4.0                                                   |
| ------------------------------------------------------ | ----------------------------------------------------- |
| `result.residency`                                     | `result.kind`                                         |
| `"resident"`                                           | `"encoded"`                                           |
| `ResidentIINData` / `NonResidentIINData` / `Residency` | `EncodedIINData` / `UnencodedIINData` / `IINKind`     |
| `birthYear`, `birthMonth`, `birthDay`                  | `birth?.year`, `birth?.month`, `birth?.day`           |
| `birthDate`                                            | removed; build it from `birth` (see below)            |
| `"unknown"` (7th digit 7–9)                            | `"undocumented"`                                      |
| `registrationYear`, `registrationMonth` (BIN)          | `registration?.shortYear`, `registration?.month`      |

```ts
// 3.x
if (r.type === "IIN" && r.residency === "resident" && r.birthDate) {
  use(r.birthYear);
}
// 4.0
if (r.type === "IIN" && r.kind === "encoded" && r.birth) {
  use(r.birth.year);
}
```

- **`"resident"` was renamed** because it suggested legal residency. It only ever meant that the 7th digit encodes century and gender.
- **The birth fields are one `birth` object**, `null` when the encoded date doesn't exist, so one check covers all of them.
- **`birthDate` was removed.** It duplicated year/month/day, turned into a string after a JSON round trip, and its UTC midnight displayed as the previous day west of UTC. If you need a `Date`: `new Date(Date.UTC(b.year, b.month - 1, b.day))`.
- **`"unknown"` is now `"undocumented"`:** the value means the 7th digit (7–9) has no documented meaning, not that parsing failed.
- **BIN registration is validated:** a month outside 1–12 gives `registration: null`, so the year isn't available for those BINs either (3.x returned both unchecked). The year is named `shortYear` because only its last two digits are encoded.
- **Plain JavaScript gets no error for the old names:** `r.residency`, `r.birthDate`, `r.birthYear`, `r.birthMonth`, `r.birthDay`, `r.registrationYear` and `r.registrationMonth` now read as `undefined`, so a check like `r.residency === "resident"` silently becomes `false`. The same goes for `r.kind === "unknown"`. Search your code for these names.
- **New exported types:** `EncodedIINData`, `UnencodedIINData`, `IINKind`, `Birth`, `BINRegistration`.

## Migrating from 2.x to 3.0

- **Foreign-citizen IINs are now valid.** `parse`, `isValid` and `validate` accept a 7th digit of `0` (and `7`–`9`) instead of failing with `INVALID_STRUCTURE`.
- **`IINData` is now a union** (`ResidentIINData | NonResidentIINData`), so reading `result.gender` after checking only `result.type === "IIN"` is a compile error. Narrow on the new `residency` field first:
  ```ts
  if (result.type === "IIN" && result.residency === "resident") {
    result.gender;
  }
  ```
- **Birth fields can be `null`.** An IIN whose encoded date does not exist is valid; `birthDate`, `birthYear`, `birthMonth` and `birthDay` are `null`.
- **`isValid` returns `true` for more numbers**, including `000000000000`. Guard on `residency` and on `null` birth fields before using them — in plain JavaScript too, where `parse(x).birthDate.toISOString()` can now throw a `TypeError`.
- **Error codes changed.** `INVALID_DATE` and `INVALID_STRUCTURE` were removed, since neither is thrown any more. `INVALID_TYPE` was added for non-string input: `validate(null)` used to return `INVALID_STRUCTURE` and now returns `INVALID_TYPE`. The codes are exported as `IINBINErrorCode`.
- **`isValid` and `validate` rethrow unexpected errors** instead of reporting them as an invalid value.
- **Result fields are `readonly`.**
- **New exported types:** `ResidentIINData`, `NonResidentIINData`, `Residency`, `IINBINErrorCode`.

## Development

```bash
npm install
npm test          # run tests
npm run build     # build for production
npm run typecheck # type-check without emitting
```

### Releasing

Pushing a `vX.Y.Z` tag runs the [Release workflow](.github/workflows/release.yml). It checks that the tag matches `package.json` and that the commit is on `master`, runs the tests on Node 18/20/22, publishes to npm and creates a GitHub release. Only stable versions are released; prerelease tags such as `v3.1.0-rc.1` don't start the workflow.

**One-time setup** (npmjs.com, needs a maintainer login): `iin-bin` → Settings → Trusted Publisher → GitHub Actions, with user `DiyazY`, repository `IIN-BIN`, workflow `release.yml` and no environment. The fields are case-sensitive and npm doesn't check them until the first publish; a configuration that hasn't published within 2 days expires. The workflow then publishes with an OIDC token instead of an `NPM_TOKEN` secret, and npm adds provenance. Afterwards, consider Settings → Publishing access → "Require two-factor authentication and disallow tokens".

**Releasing**, from an up-to-date, clean `master`:

```bash
npm version patch          # fix; minor = new feature; major = breaking change
git push --atomic --follow-tags
```

If `package.json` already has the new version (e.g. it was bumped in the PR), tag it instead: `git tag -a vX.Y.Z -m vX.Y.Z && git push origin vX.Y.Z`.

`npm version` bumps `package.json`, commits and creates an annotated tag. `--follow-tags` pushes only annotated tags, so a tag made with plain `git tag vX.Y.Z` would not be pushed. `--atomic` keeps the tag from being pushed if the branch push is rejected.

**If a release run fails:**

- **A flaky failure** (network, registry outage): use "Re-run failed jobs".
- **The tag check or tests failed because of the code:** re-running uses the same commit, so fix it on `master`, then move the tag from an up-to-date `master`: `git switch master && git pull && git tag -fa vX.Y.Z -m vX.Y.Z && git push -f origin vX.Y.Z`. The tag move starts a new run; don't re-run the old one (it would stop, because the tag no longer points at its commit).
- **Publish failed with ENEEDAUTH, 401 or 404:** the trusted publisher settings don't match; fix them, then use "Re-run failed jobs". No tag move is needed.
- **Published, but the GitHub release step failed:** use "Re-run failed jobs"; only the release job runs again. ("Re-run all jobs" is safe too: publishing is skipped when npm already has the version from the same commit, and so is creating a release that already exists.)
- **Publish failed with E403 "cannot publish over the previously published versions"** right after an earlier attempt: npm may not show the new version yet. Wait a few minutes, then use "Re-run failed jobs".
- **A bad version reached npm:** versions can't be republished. Release a fixed patch and run `npm deprecate iin-bin@X.Y.Z "<reason>"`.

## License

MIT
