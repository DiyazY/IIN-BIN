import { describe, it, expect, vi, afterEach } from "vitest";
import { parse, isValid, validate } from "./parse";
import { IINBINError } from "./types";
import type { ParseResult, ResidentIINData } from "./types";

function assertResident(r: ParseResult): asserts r is ResidentIINData {
  if (r.type !== "IIN" || r.residency !== "resident") {
    throw new Error(`expected a resident IIN, got ${JSON.stringify(r)}`);
  }
}

describe("parse", () => {
  describe("validation", () => {
    it("rejects values shorter than 12 digits", () => {
      expect(() => parse("12345")).toThrow(IINBINError);
      expect(() => parse("12345")).toThrow("Expected 12 digits, got 5");
    });

    it("rejects values longer than 12 digits", () => {
      expect(() => parse("1234567890123")).toThrow(IINBINError);
    });

    it("rejects empty string", () => {
      expect(() => parse("")).toThrow(IINBINError);
    });

    it.each([null, undefined, 780421334966])(
      "rejects non-string input %s with INVALID_TYPE (plain JS callers)",
      (value) => {
        expect(() => parse(value as unknown as string)).toThrow(
          expect.objectContaining({ name: "IINBINError", code: "INVALID_TYPE" }),
        );
        expect(isValid(value as unknown as string)).toBe(false);
        expect(validate(value as unknown as string)?.code).toBe("INVALID_TYPE");
      },
    );

    it("names the received type in the INVALID_TYPE message", () => {
      expect(() => parse(null as unknown as string)).toThrow(
        "Expected a string, got null",
      );
      expect(() => parse(123 as unknown as string)).toThrow(
        "Expected a string, got number",
      );
    });

    it("rejects non-numeric characters", () => {
      expect(() => parse("93051740000a")).toThrow(IINBINError);
      expect(() => parse("93051740000a")).toThrow(
        "Value must contain only digits",
      );
    });

    it("rejects values with spaces", () => {
      expect(() => parse("930517 40000")).toThrow(IINBINError);
    });

    it("rejects invalid checksum", () => {
      expect(() => parse("930517400001")).toThrow(IINBINError);
      expect(() => parse("930517400001")).toThrow("Invalid checksum");
    });

    it("error has correct code for length", () => {
      expect(() => parse("123")).toThrow(
        expect.objectContaining({ name: "IINBINError", code: "INVALID_LENGTH" }),
      );
    });

    it("error has correct code for characters", () => {
      expect(() => parse("93051740000a")).toThrow(
        expect.objectContaining({ name: "IINBINError", code: "INVALID_CHARACTERS" }),
      );
    });

    it("error has correct code for checksum", () => {
      expect(() => parse("930517400001")).toThrow(
        expect.objectContaining({ name: "IINBINError", code: "INVALID_CHECKSUM" }),
      );
    });
  });

  describe("IIN parsing", () => {
    it("parses a valid male IIN (20th century)", () => {
      const result = parse("780421334966");
      expect(result.type).toBe("IIN");
      expect(result.value).toBe("780421334966");
      assertResident(result);
      expect(result.gender).toBe("male");
      expect(result.birthYear).toBe(1978);
      expect(result.birthMonth).toBe(4);
      expect(result.birthDay).toBe(21);
      expect(result.birthDate).toEqual(new Date(Date.UTC(1978, 3, 21)));
      expect(result.registrationNumber).toBe("3496");
    });

    it("parses a valid female IIN (even 7th digit)", () => {
      // 900910461678: 7th digit = 4 (even = female, 20th century)
      const result = parse("900910461678");
      expect(result.type).toBe("IIN");
      assertResident(result);
      expect(result.gender).toBe("female");
      expect(result.birthYear).toBe(1990);
      expect(result.birthMonth).toBe(9);
      expect(result.birthDay).toBe(10);
    });

    it("detects 21st century birth (7th digit = 5)", () => {
      // 050101500139: 7th digit = 5 (odd = male, 21st century)
      const result = parse("050101500139");
      expect(result.type).toBe("IIN");
      assertResident(result);
      expect(result.birthYear).toBe(2005);
      expect(result.birthMonth).toBe(1);
      expect(result.birthDay).toBe(1);
      expect(result.gender).toBe("male");
    });

    it("detects 19th century birth (7th digit = 2)", () => {
      // 990101200106: 7th digit = 2 (even = female, 19th century)
      const result = parse("990101200106");
      expect(result.type).toBe("IIN");
      assertResident(result);
      expect(result.birthYear).toBe(1899);
      expect(result.birthMonth).toBe(1);
      expect(result.birthDay).toBe(1);
      expect(result.gender).toBe("female");
    });
  });

  describe("IIN residency", () => {
    it.each([
      // value,         7th digit, gender,   birthYear
      ["850612100000", 1, "male", 1885],
      ["990101200106", 2, "female", 1899],
      ["780421334966", 3, "male", 1978],
      ["900910461678", 4, "female", 1990],
      ["050101500139", 5, "male", 2005],
      ["080315600006", 6, "female", 2008],
    ] as const)(
      "decodes %s (7th digit %i) as resident %s born %i",
      (value, _digit, gender, birthYear) => {
        const result = parse(value);
        assertResident(result);
        expect(result.gender).toBe(gender);
        expect(result.birthYear).toBe(birthYear);
      },
    );

    it("parses a foreign-citizen IIN (7th digit = 0) without personal data", () => {
      // Example from issue #2
      expect(parse("850315010007")).toStrictEqual({
        value: "850315010007",
        type: "IIN",
        residency: "foreign",
        registrationNumber: "1000",
      });
    });

    it.each([
      ["031215700002", "0000"],
      ["880611800005", "0000"],
      ["770101900006", "0000"],
    ])(
      "accepts IIN %s with undocumented 7th digit (7-9) as unknown residency",
      (value, registrationNumber) => {
        expect(parse(value)).toStrictEqual({
          value,
          type: "IIN",
          residency: "unknown",
          registrationNumber,
        });
      },
    );

    it("still rejects a foreign IIN with a wrong checksum", () => {
      expect(() => parse("850315010008")).toThrow("Invalid checksum");
    });
  });

  describe("IIN with a date that does not exist", () => {
    // Since decree №853 (26.08.2013) the IIN digits are not required to
    // match personal data, so a non-existent date is not a validation error.
    it("accepts month 13 and returns null birth fields", () => {
      const result = parse("911301300009");
      expect(result.type).toBe("IIN");
      assertResident(result);
      expect(result.gender).toBe("male");
      expect(result.birthDate).toBeNull();
      expect(result.birthYear).toBeNull();
      expect(result.birthMonth).toBeNull();
      expect(result.birthDay).toBeNull();
    });

    it("accepts February 30 and returns null birth fields", () => {
      const result = parse("900230400005");
      assertResident(result);
      expect(result.gender).toBe("female");
      expect(result.birthDate).toBeNull();
      expect(result.birthYear).toBeNull();
      expect(result.birthMonth).toBeNull();
      expect(result.birthDay).toBeNull();
    });

    it("accepts month 00 and returns a null birth date", () => {
      const result = parse("900001300003");
      assertResident(result);
      expect(result.birthDate).toBeNull();
    });

    it("uses the decoded century for leap years: 1900-02-29 does not exist", () => {
      const result = parse("000229400001");
      assertResident(result);
      expect(result.birthDate).toBeNull();
    });

    it("uses the decoded century for leap years: 2000-02-29 exists", () => {
      const result = parse("000229600004");
      assertResident(result);
      expect(result.birthDate).toEqual(new Date(Date.UTC(2000, 1, 29)));
    });
  });

  describe("BIN parsing", () => {
    it("parses a valid resident BIN (head-office)", () => {
      const result = parse("141240011786");
      expect(result.type).toBe("BIN");
      expect(result.value).toBe("141240011786");
      if (result.type === "BIN") {
        expect(result.registrationYear).toBe(14);
        expect(result.registrationMonth).toBe(12);
        expect(result.legalEntityType).toBe("resident");
        expect(result.legalEntityAttribute).toBe("head-office");
      }
    });

    it("identifies non-resident entity type", () => {
      // 160550000836: 5th digit = 5 (non-resident)
      const result = parse("160550000836");
      expect(result.type).toBe("BIN");
      if (result.type === "BIN") {
        expect(result.legalEntityType).toBe("non-resident");
      }
    });

    it("identifies individual-entrepreneur entity type", () => {
      // 910160001347: 5th digit = 6 (individual-entrepreneur)
      const result = parse("910160001347");
      expect(result.type).toBe("BIN");
      if (result.type === "BIN") {
        expect(result.legalEntityType).toBe("individual-entrepreneur");
      }
    });

    it("identifies branch-office attribute", () => {
      // 070841002994: 6th digit = 1 (branch-office)
      const result = parse("070841002994");
      expect(result.type).toBe("BIN");
      if (result.type === "BIN") {
        expect(result.legalEntityAttribute).toBe("branch-office");
      }
    });
  });
});

describe("unexpected errors", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("isValid and validate rethrow errors that are not IINBINError", () => {
    vi.spyOn(RegExp.prototype, "test").mockImplementation(() => {
      throw new Error("boom");
    });
    expect(() => isValid("930517400000")).toThrow("boom");
    expect(() => validate("930517400000")).toThrow("boom");
  });
});

describe("isValid", () => {
  it("returns true for valid IIN", () => {
    expect(isValid("780421334966")).toBe(true);
  });

  it("returns true for valid BIN", () => {
    expect(isValid("141240011786")).toBe(true);
  });

  it("returns true for a foreign-citizen IIN (issue #2)", () => {
    expect(isValid("850315010007")).toBe(true);
  });

  it("returns true for an IIN whose date does not exist", () => {
    expect(isValid("911301300009")).toBe(true);
  });

  it("returns true for all zeros: it passes the checksum and reads as a foreign IIN", () => {
    // Placeholder-looking, but structurally valid; rejecting it is up to the app
    expect(isValid("000000000000")).toBe(true);
  });

  it.each(["031215700002", "880611800005", "770101900006"])(
    "returns true for IIN %s with 7th digit 7-9",
    (value) => {
      expect(isValid(value)).toBe(true);
    },
  );

  it("returns false for invalid checksum", () => {
    expect(isValid("930517400001")).toBe(false);
  });

  it("returns false for wrong length", () => {
    expect(isValid("123")).toBe(false);
  });

  it("returns false for non-numeric", () => {
    expect(isValid("abcdefghijkl")).toBe(false);
  });

  it("returns false for empty string", () => {
    expect(isValid("")).toBe(false);
  });
});

describe("validate", () => {
  it("returns null for valid IIN", () => {
    expect(validate("780421334966")).toBeNull();
  });

  it("returns null for valid BIN", () => {
    expect(validate("141240011786")).toBeNull();
  });

  it("returns null for a foreign-citizen IIN (issue #2)", () => {
    expect(validate("850315010007")).toBeNull();
  });

  it("returns null for an IIN whose date does not exist", () => {
    expect(validate("911301300009")).toBeNull();
  });

  it("returns null for an IIN with 7th digit 7-9", () => {
    expect(validate("880611800005")).toBeNull();
  });

  it("returns error for invalid length", () => {
    const err = validate("123");
    expect(err).toBeInstanceOf(IINBINError);
    expect(err!.code).toBe("INVALID_LENGTH");
  });

  it("returns error for invalid characters", () => {
    const err = validate("93051740000a");
    expect(err).toBeInstanceOf(IINBINError);
    expect(err!.code).toBe("INVALID_CHARACTERS");
  });

  it("returns error for invalid checksum", () => {
    const err = validate("930517400001");
    expect(err).toBeInstanceOf(IINBINError);
    expect(err!.code).toBe("INVALID_CHECKSUM");
  });
});
