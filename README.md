# iin-bin

Validate and parse Kazakhstan **IIN** (Individual Identification Number) and **BIN** (Business Identification Number) — the 12-digit identifiers used for individuals and legal entities in Kazakhstan.

[What is IIN/BIN?](https://ru.wikipedia.org/wiki/%D0%98%D0%BD%D0%B4%D0%B8%D0%B2%D0%B8%D0%B4%D1%83%D0%B0%D0%BB%D1%8C%D0%BD%D1%8B%D0%B9_%D0%B8%D0%B4%D0%B5%D0%BD%D1%82%D0%B8%D1%84%D0%B8%D0%BA%D0%B0%D1%86%D0%B8%D0%BE%D0%BD%D0%BD%D1%8B%D0%B9_%D0%BD%D0%BE%D0%BC%D0%B5%D1%80)

## Features

- Full checksum validation (two-stage mod-11 algorithm)
- Automatic IIN vs BIN detection
- **IIN**: detects foreign-citizen IINs; extracts gender, birth date, registration number
- **BIN**: extracts registration date, legal entity type, structural attribute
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
  result.residency; // "resident" | "foreign" | "unknown"
  result.registrationNumber; // "3496"

  if (result.residency === "resident") {
    result.gender; // "male"
    result.birthDate; // Date(1978-04-21) — or null if the encoded date does not exist
    result.birthYear; // 1978
    result.birthMonth; // 4
    result.birthDay; // 21
  }
}

parse("850315010007");
// { value: "850315010007", type: "IIN", residency: "foreign", registrationNumber: "1000" }

const bin = parse("141240011786");

if (bin.type === "BIN") {
  bin.registrationYear; // 14
  bin.registrationMonth; // 12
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

- IINs with a non-existent encoded date (e.g. month 13) are valid; their birth fields are `null`.
- IINs of foreign citizens (7th digit `0`) are valid and carry no gender or birth date.
- IINs with an undocumented 7th digit (`7`–`9`) are valid, with `residency: "unknown"`.

Don't use the decoded fields to check someone's identity.

`000000000000` is valid too: it passes the checksum and reads as a foreign IIN. If you need to reject placeholder input, do it in your app.

IIN vs BIN is decided by the 5th digit (`0`–`3` → IIN, `4`–`9` → BIN). That digit is also the tens digit of the IIN's encoded day, so an IIN encoding day 40 or later is reported as a BIN.

| 7th digit | `residency`  | Decoded fields                          |
| --------- | ------------ | --------------------------------------- |
| 1–6       | `"resident"` | gender, birth date (century from digit) |
| 0         | `"foreign"`  | —                                       |
| 7–9       | `"unknown"`  | —                                       |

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

All result fields are `readonly`. Union values (`Residency`, `LegalEntityType`, `LegalEntityAttribute`, `IINBINErrorCode`) may gain members in minor releases, so keep a `default` branch when switching on them. Exported types: `ParseResult`, `IINData`, `ResidentIINData`, `NonResidentIINData`, `BINData`, `Residency`, `Gender`, `LegalEntityType`, `LegalEntityAttribute`, `IdType`, `IINBINErrorCode`.

```ts
type IINData = ResidentIINData | NonResidentIINData;

type ResidentIINData = {
  readonly value: string;
  readonly type: "IIN";
  readonly residency: "resident";
  readonly gender: "male" | "female";
  readonly birthDate: Date | null; // null when the encoded date does not exist
  readonly birthYear: number | null;
  readonly birthMonth: number | null;
  readonly birthDay: number | null;
  readonly registrationNumber: string;
};

type NonResidentIINData = {
  readonly value: string;
  readonly type: "IIN";
  readonly residency: "foreign" | "unknown";
  readonly registrationNumber: string;
};

type BINData = {
  readonly value: string;
  readonly type: "BIN";
  readonly registrationYear: number;
  readonly registrationMonth: number;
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
```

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

**First release (3.0.0):** `package.json` already has the version, so only tag it:

```bash
git switch master && git pull
git tag -a v3.0.0 -m v3.0.0
git push origin v3.0.0
```

**Later releases**, from an up-to-date, clean `master`:

```bash
npm version patch          # fix; minor = new feature; major = breaking change
git push --atomic --follow-tags
```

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
