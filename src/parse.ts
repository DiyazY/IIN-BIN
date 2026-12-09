import type {
  IdType,
  Gender,
  LegalEntityType,
  LegalEntityAttribute,
  IINData,
  IINKind,
  Birth,
  EncodedIINData,
  UnencodedIINData,
  BINData,
  BINRegistration,
  ParseResult,
} from "./types";
import { IINBINError } from "./types";

const FIRST_WEIGHTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
const SECOND_WEIGHTS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 1, 2] as const;

function computeChecksum(digits: number[], weights: readonly number[]): number {
  let sum = 0;
  for (let i = 0; i < 11; i++) {
    sum += digits[i] * weights[i];
  }
  return sum % 11;
}

function validateChecksum(digits: number[]): void {
  let check = computeChecksum(digits, FIRST_WEIGHTS);
  if (check === 10) {
    check = computeChecksum(digits, SECOND_WEIGHTS);
  }
  if (check === 10 || check !== digits[11]) {
    throw new IINBINError(
      "Invalid checksum — the number does not pass control verification",
      "INVALID_CHECKSUM",
    );
  }
}

function determineType(fifthDigit: number): IdType {
  return fifthDigit <= 3 ? "IIN" : "BIN";
}

function getGender(seventhDigit: number): Gender {
  return seventhDigit % 2 === 1 ? "male" : "female";
}

function getKind(seventhDigit: number): IINKind {
  if (seventhDigit >= 1 && seventhDigit <= 6) return "encoded";
  if (seventhDigit === 0) return "foreign";
  return "unknown";
}

/** Century prefix for an encoded IIN (7th digit 1–6): 1-2 → 18, 3-4 → 19, 5-6 → 20. */
function getBirthCentury(seventhDigit: number): number {
  return 17 + Math.ceil(seventhDigit / 2);
}

/**
 * Decode the encoded birth date, or `null` if it does not exist.
 * A non-existent date is not an error: IIN digits are not required
 * to match personal data (decree №853, 26.08.2013).
 */
function decodeBirth(value: string, seventhDigit: number): Birth | null {
  const year =
    getBirthCentury(seventhDigit) * 100 + parseInt(value.substring(0, 2), 10);
  const month = parseInt(value.substring(2, 4), 10);
  const day = parseInt(value.substring(4, 6), 10);

  const date = new Date(Date.UTC(year, month - 1, day));

  // Date.UTC rolls over invalid values (month 13, Feb 30) — detect that
  const exists =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;

  return exists ? { date, year, month, day } : null;
}

function parseIIN(value: string, seventhDigit: number): IINData {
  const registrationNumber = value.substring(7, 11);
  const kind = getKind(seventhDigit);

  if (kind !== "encoded") {
    return {
      value,
      type: "IIN",
      kind,
      registrationNumber,
    } satisfies UnencodedIINData;
  }

  return {
    value,
    type: "IIN",
    kind,
    gender: getGender(seventhDigit),
    birth: decodeBirth(value, seventhDigit),
    registrationNumber,
  } satisfies EncodedIINData;
}

function getLegalEntityType(fifthDigit: number): LegalEntityType {
  switch (fifthDigit) {
    case 4:
      return "resident";
    case 5:
      return "non-resident";
    case 6:
      return "individual-entrepreneur";
    default:
      return "reserved";
  }
}

function getLegalEntityAttribute(
  sixthDigit: number,
): LegalEntityAttribute | null {
  switch (sixthDigit) {
    case 0:
      return "head-office";
    case 1:
      return "branch-office";
    case 2:
      return "representative-office";
    case 3:
      return "isolated-structural-unit";
    case 4:
      return "peasant-farming";
    default:
      return null;
  }
}

/** Decode a BIN's registration date, or `null` if the month is not 1–12. */
function decodeRegistration(value: string): BINRegistration | null {
  const shortYear = parseInt(value.substring(0, 2), 10);
  const month = parseInt(value.substring(2, 4), 10);
  return month >= 1 && month <= 12 ? { shortYear, month } : null;
}

/**
 * Parse and validate a Kazakhstan IIN or BIN string.
 *
 * Only length, digits and checksum decide validity. Decoded IIN
 * fields are informational: see {@link EncodedIINData}.
 *
 * @param value - A 12-digit IIN or BIN string
 * @returns Parsed data — either `IINData` or `BINData` depending on the type
 * @throws {IINBINError} If the value is invalid
 *
 * @example
 * ```ts
 * const result = parse("780421334966");
 * if (result.type === "IIN" && result.kind === "encoded") {
 *   console.log(result.gender);      // "male"
 *   console.log(result.birth?.year); // 1978; birth is null if the encoded date does not exist
 * }
 *
 * parse("850315010007"); // { type: "IIN", kind: "foreign", ... }
 * ```
 */
export function parse(value: string): ParseResult {
  if (typeof value !== "string") {
    throw new IINBINError(
      `Expected a string, got ${value === null ? "null" : typeof value}`,
      "INVALID_TYPE",
    );
  }

  if (value.length !== 12) {
    throw new IINBINError(
      `Expected 12 digits, got ${value.length}`,
      "INVALID_LENGTH",
    );
  }

  if (!/^[0-9]{12}$/.test(value)) {
    throw new IINBINError(
      "Value must contain only digits",
      "INVALID_CHARACTERS",
    );
  }

  const digits = Array.from(value, (ch) => parseInt(ch, 10));
  validateChecksum(digits);

  const type = determineType(digits[4]);

  if (type === "IIN") {
    return parseIIN(value, digits[6]);
  }

  return {
    value,
    type: "BIN",
    registration: decodeRegistration(value),
    legalEntityType: getLegalEntityType(digits[4]),
    legalEntityAttribute: getLegalEntityAttribute(digits[5]),
  } satisfies BINData;
}

/**
 * Validate a Kazakhstan IIN or BIN string without throwing.
 *
 * @param value - A string to validate
 * @returns `true` if the value is a valid IIN or BIN
 *
 * @example
 * ```ts
 * isValid("780421334966"); // true
 * isValid("930517400001"); // false (checksum)
 * ```
 */
export function isValid(value: string): boolean {
  try {
    parse(value);
    return true;
  } catch (e) {
    if (e instanceof IINBINError) return false;
    throw e; // a bug, not an invalid value
  }
}

/**
 * Validate and return errors (if any) for a given value.
 *
 * @param value - A string to validate
 * @returns `null` if valid, or an `IINBINError` describing the problem
 *
 * @example
 * ```ts
 * const error = validate("123");
 * if (error) {
 *   console.log(error.code);    // "INVALID_LENGTH"
 *   console.log(error.message); // "Expected 12 digits, got 3"
 * }
 * ```
 */
export function validate(value: string): IINBINError | null {
  try {
    parse(value);
    return null;
  } catch (e) {
    if (e instanceof IINBINError) return e;
    throw e; // a bug, not an invalid value
  }
}
