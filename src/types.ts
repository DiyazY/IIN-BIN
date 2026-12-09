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
 * What the 7th digit of an IIN says:
 * - `"encoded"` — 1–6, the digit encodes the birth century and gender
 * - `"foreign"` — 0, issued to foreign citizens
 * - `"unknown"` — 7–9, not documented; still a valid IIN
 */
export type IINKind = "encoded" | "foreign" | "unknown";

/** Birth date encoded in an IIN. All fields describe the same date. */
export interface Birth {
  /** UTC midnight of the encoded date; a new `Date` per parse. `JSON.stringify` turns it into an ISO string. */
  readonly date: Date;
  readonly year: number;
  /** 1–12 */
  readonly month: number;
  /** 1–31 */
  readonly day: number;
}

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
 * real birth date or gender. `birth` is `null` when the encoded date
 * does not exist (e.g. month 13).
 */
export interface EncodedIINData extends IINBase {
  readonly kind: "encoded";
  readonly gender: Gender;
  readonly birth: Birth | null;
}

/** IIN with a 7th digit of 0 (foreign citizen) or 7–9 (undocumented). No personal data is decoded. */
export interface UnencodedIINData extends IINBase {
  readonly kind: "foreign" | "unknown";
}

/** Parsed result for an IIN (individual) */
export type IINData = EncodedIINData | UnencodedIINData;

/** Registration date encoded in the first four digits of a BIN */
export interface BINRegistration {
  /** Last two digits of the registration year, e.g. `14`; the century is not encoded */
  readonly shortYear: number;
  /** 1–12 */
  readonly month: number;
}

/** Parsed result for a BIN (business) */
export interface BINData {
  readonly value: string;
  readonly type: "BIN";
  /** `null` when the encoded month is not 1–12; informational, like decoded IIN fields */
  readonly registration: BINRegistration | null;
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
