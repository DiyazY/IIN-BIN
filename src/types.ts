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

/** Parsed result for an IIN (individual) */
export interface IINData {
  value: string;
  type: "IIN";
  gender: Gender;
  birthDate: Date;
  birthYear: number;
  birthMonth: number;
  birthDay: number;
  registrationNumber: string;
}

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
      | "INVALID_DATE"
      | "INVALID_STRUCTURE",
  ) {
    super(message);
    this.name = "IINBINError";
  }
}
