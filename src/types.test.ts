/**
 * Compile-time checks of the public API types.
 * Run by `npm run typecheck:test` (tsconfig.test.json); the runtime
 * test below only exists so vitest accepts the file.
 */
import { describe, it, expectTypeOf } from "vitest";
import { parse } from "./index";
import type {
  IINBINErrorCode,
  IINData,
  ResidentIINData,
  NonResidentIINData,
  Residency,
} from "./index";

describe("public types", () => {
  it("compiles", () => {
    const result = parse("780421334966");

    if (result.type === "IIN") {
      expectTypeOf(result).toEqualTypeOf<IINData>();
      expectTypeOf(result.residency).toEqualTypeOf<Residency>();

      // Personal data is only reachable after narrowing on residency
      // @ts-expect-error gender does not exist on NonResidentIINData
      void result.gender;

      if (result.residency === "resident") {
        expectTypeOf(result).toEqualTypeOf<ResidentIINData>();
        expectTypeOf(result.birthDate).toEqualTypeOf<Date | null>();
        expectTypeOf(result.birthYear).toEqualTypeOf<number | null>();
      } else {
        expectTypeOf(result).toEqualTypeOf<NonResidentIINData>();
      }

      // Results are read-only
      // @ts-expect-error value is readonly
      result.value = "000000000000";
    }

    expectTypeOf<IINBINErrorCode>().toEqualTypeOf<
      "INVALID_TYPE" | "INVALID_LENGTH" | "INVALID_CHARACTERS" | "INVALID_CHECKSUM"
    >();
  });
});
