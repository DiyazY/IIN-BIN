import { describe, it, expect } from "vitest";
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

    it("rejects non-numeric characters", () => {
      expect(() => parse("90112330025a")).toThrow(IINBINError);
      expect(() => parse("90112330025a")).toThrow(
        "Value must contain only digits",
      );
    });

    it("rejects values with spaces", () => {
      expect(() => parse("901123 00258")).toThrow(IINBINError);
    });

    it("rejects invalid checksum", () => {
      expect(() => parse("901123300254")).toThrow(IINBINError);
      expect(() => parse("901123300254")).toThrow("Invalid checksum");
    });

    it("error has correct code for length", () => {
      try {
        parse("123");
      } catch (e) {
        expect(e).toBeInstanceOf(IINBINError);
        expect((e as IINBINError).code).toBe("INVALID_LENGTH");
      }
    });

    it("error has correct code for characters", () => {
      try {
        parse("90112330025a");
      } catch (e) {
        expect(e).toBeInstanceOf(IINBINError);
        expect((e as IINBINError).code).toBe("INVALID_CHARACTERS");
      }
    });

    it("error has correct code for checksum", () => {
      try {
        parse("901123300254");
      } catch (e) {
        expect(e).toBeInstanceOf(IINBINError);
        expect((e as IINBINError).code).toBe("INVALID_CHECKSUM");
      }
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
    it("marks IINs with 7th digit 1-6 as resident", () => {
      const result = parse("780421334966");
      expect(result.type).toBe("IIN");
      if (result.type === "IIN") {
        expect(result.residency).toBe("resident");
      }
    });

    it("parses a foreign-citizen IIN (7th digit = 0) without personal data", () => {
      // Example from issue #2
      const result = parse("850315010007");
      expect(result.type).toBe("IIN");
      if (result.type === "IIN") {
        expect(result.residency).toBe("foreign");
        expect(result.registrationNumber).toBe("1000");
        expect(result).not.toHaveProperty("gender");
        expect(result).not.toHaveProperty("birthDate");
      }
    });

    it.each(["031215700002", "880611800005", "770101900006"])(
      "accepts IIN %s with undocumented 7th digit (7-9) as unknown residency",
      (value) => {
        const result = parse(value);
        expect(result.type).toBe("IIN");
        if (result.type === "IIN") {
          expect(result.residency).toBe("unknown");
          expect(result).not.toHaveProperty("gender");
        }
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

    it("accepts February 30 and returns a null birth date", () => {
      const result = parse("900230400005");
      assertResident(result);
      expect(result.gender).toBe("female");
      expect(result.birthDate).toBeNull();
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

  it("returns false for invalid checksum", () => {
    expect(isValid("901123300254")).toBe(false);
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

  it("returns error for invalid length", () => {
    const err = validate("123");
    expect(err).toBeInstanceOf(IINBINError);
    expect(err!.code).toBe("INVALID_LENGTH");
  });

  it("returns error for invalid characters", () => {
    const err = validate("90112330025a");
    expect(err).toBeInstanceOf(IINBINError);
    expect(err!.code).toBe("INVALID_CHARACTERS");
  });

  it("returns error for invalid checksum", () => {
    const err = validate("901123300254");
    expect(err).toBeInstanceOf(IINBINError);
    expect(err!.code).toBe("INVALID_CHECKSUM");
  });
});
