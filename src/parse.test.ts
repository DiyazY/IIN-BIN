import { describe, it, expect } from "vitest";
import { parse, isValid, validate } from "./parse";
import { IINBINError } from "./types";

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
      const result = parse("901123300258");
      expect(result.type).toBe("IIN");
      expect(result.value).toBe("901123300258");
      if (result.type === "IIN") {
        expect(result.gender).toBe("male");
        expect(result.birthYear).toBe(1990);
        expect(result.birthMonth).toBe(11);
        expect(result.birthDay).toBe(23);
        expect(result.birthDate).toEqual(new Date(Date.UTC(1990, 10, 23)));
        expect(result.registrationNumber).toBe("0025");
      }
    });

    it("parses a valid female IIN (even 7th digit)", () => {
      // 880515400375: 7th digit = 4 (even = female, 20th century)
      const result = parse("880515400375");
      expect(result.type).toBe("IIN");
      if (result.type === "IIN") {
        expect(result.gender).toBe("female");
        expect(result.birthYear).toBe(1988);
        expect(result.birthMonth).toBe(5);
        expect(result.birthDay).toBe(15);
      }
    });

    it("detects 21st century birth (7th digit = 5)", () => {
      // 050101500139: 7th digit = 5 (odd = male, 21st century)
      const result = parse("050101500139");
      expect(result.type).toBe("IIN");
      if (result.type === "IIN") {
        expect(result.birthYear).toBe(2005);
        expect(result.birthMonth).toBe(1);
        expect(result.birthDay).toBe(1);
        expect(result.gender).toBe("male");
      }
    });

    it("detects 19th century birth (7th digit = 2)", () => {
      // 990101200106: 7th digit = 2 (even = female, 19th century)
      const result = parse("990101200106");
      expect(result.type).toBe("IIN");
      if (result.type === "IIN") {
        expect(result.birthYear).toBe(1899);
        expect(result.birthMonth).toBe(1);
        expect(result.birthDay).toBe(1);
        expect(result.gender).toBe("female");
      }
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
    expect(isValid("901123300258")).toBe(true);
  });

  it("returns true for valid BIN", () => {
    expect(isValid("141240011786")).toBe(true);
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
    expect(validate("901123300258")).toBeNull();
  });

  it("returns null for valid BIN", () => {
    expect(validate("141240011786")).toBeNull();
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
