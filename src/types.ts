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
 */
export type Residency = "resident" | "foreign" | "unknown";

interface IINBase {
  value: string;
  type: "IIN";
  registrationNumber: string;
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
  residency: "resident";
  gender: Gender;
  birthDate: Date | null;
  birthYear: number | null;
  birthMonth: number | null;
  birthDay: number | null;
}

/** IIN with a 7th digit of 0 (foreign citizen) or 7–9 (undocumented). No personal data is decoded. */
export interface NonResidentIINData extends IINBase {
  residency: "foreign" | "unknown";
}

/** Parsed result for an IIN (individual) */
export type IINData = ResidentIINData | NonResidentIINData;

/** Parsed result for a BIN (business) */
export interface BINData {
  value: string;
  type: "BIN";
  registrationYear: number;
  registrationMonth: number;
  legalEntityType: LegalEntityType;
  legalEntityAttribute: LegalEntityAttribute | null;
}

/** Union of all possible parsed results */
export type ParseResult = IINData | BINData;

/** Validation error with a descriptive code */
export class IINBINError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "INVALID_LENGTH"
      | "INVALID_CHARACTERS"
      | "INVALID_CHECKSUM"
      | "INVALID_STRUCTURE",
  ) {
    super(message);
    this.name = "IINBINError";
  }
}
