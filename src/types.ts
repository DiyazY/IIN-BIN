/** The type of identification number */
export type IdType = "IIN" | "BIN";

/** Gender derived from IIN */
export type Gender = "male" | "female";

/** Legal entity type for BIN */
export type LegalEntityType =
  | "resident"
  | "non-resident"
  | "individual-entrepreneur"
  | "reserved";

/** Legal entity structural attribute for BIN */
export type LegalEntityAttribute =
  | "head-office"
  | "branch-office"
  | "representative-office"
  | "isolated-structural-unit"
  | "peasant-farming";

/**
 * Residency marker derived from the 7th digit of an IIN:
 * - `"resident"` — 1–6, the digit encodes century and gender
 * - `"foreign"`  — 0, issued to foreign citizens
 * - `"unknown"`  — 7–9, not documented; still a valid IIN
 *
 * `"resident"` only means "century and gender are encoded"; it says
 * nothing about legal residency or citizenship.
 */
export type Residency = "resident" | "foreign" | "unknown";

interface IINBase {
  readonly value: string;
  readonly type: "IIN";
  readonly registrationNumber: string;
}

/**
 * IIN with a 7th digit of 1–6.
 *
 * The decoded fields are informational only: since government decree
 * №853 (26.08.2013) IIN digits are not required to match the holder's
 * real birth date or gender. Birth fields are `null` when the encoded
 * date does not exist (e.g. month 13).
 */
export interface ResidentIINData extends IINBase {
  readonly residency: "resident";
  readonly gender: Gender;
  readonly birthDate: Date | null;
  readonly birthYear: number | null;
  readonly birthMonth: number | null;
  readonly birthDay: number | null;
}

/** IIN with a 7th digit of 0 (foreign citizen) or 7–9 (undocumented). No personal data is decoded. */
export interface NonResidentIINData extends IINBase {
  readonly residency: "foreign" | "unknown";
}

/** Parsed result for an IIN (individual) */
export type IINData = ResidentIINData | NonResidentIINData;

/** Parsed result for a BIN (business) */
export interface BINData {
  readonly value: string;
  readonly type: "BIN";
  readonly registrationYear: number;
  readonly registrationMonth: number;
  readonly legalEntityType: LegalEntityType;
  readonly legalEntityAttribute: LegalEntityAttribute | null;
}

/** Union of all possible parsed results */
export type ParseResult = IINData | BINData;

/** Error codes reported by {@link IINBINError} */
export type IINBINErrorCode =
  | "INVALID_TYPE"
  | "INVALID_LENGTH"
  | "INVALID_CHARACTERS"
  | "INVALID_CHECKSUM";

/** Validation error with a descriptive code */
export class IINBINError extends Error {
  constructor(
    message: string,
    public readonly code: IINBINErrorCode,
  ) {
    super(message);
    this.name = "IINBINError";
  }
}
