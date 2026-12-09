/**
 * Compile-time checks of the public API types.
 * vitest runs this file but it asserts nothing at runtime; the type
 * assertions are enforced only by `npm run typecheck:test`
 * (tsconfig.test.json), which CI runs.
 */
import { describe, it, expectTypeOf } from "vitest";
import { parse } from "./index";
import type {
  BINData,
  BINRegistration,
  Birth,
  EncodedIINData,
  IINBINErrorCode,
  IINData,
  IINKind,
  UnencodedIINData,
} from "./index";

describe("public types", () => {
  it("compiles", () => {
    const result = parse("780421334966");

    if (result.type === "IIN") {
      expectTypeOf(result).toEqualTypeOf<IINData>();
      expectTypeOf(result.kind).toEqualTypeOf<IINKind>();

      // Personal data is only reachable after narrowing on kind
      // @ts-expect-error gender does not exist on UnencodedIINData
      void result.gender;

      if (result.kind === "encoded") {
        expectTypeOf(result).toEqualTypeOf<EncodedIINData>();
        expectTypeOf(result.birth).toEqualTypeOf<Birth | null>();
        // One null check unlocks every birth field
        if (result.birth) {
          expectTypeOf(result.birth.day).toEqualTypeOf<number>();
          expectTypeOf(result.birth.year).toEqualTypeOf<number>();
        }
        // @ts-expect-error Birth has no date; build one from year/month/day
        void result.birth?.date;
      } else {
        expectTypeOf(result).toEqualTypeOf<UnencodedIINData>();
      }

      // Results are read-only
      // @ts-expect-error value is readonly
      result.value = "000000000000";
    } else {
      expectTypeOf(result.registration).toEqualTypeOf<BINRegistration | null>();
    }

    // Every result field is readonly
    expectTypeOf<EncodedIINData>().toEqualTypeOf<Readonly<EncodedIINData>>();
    expectTypeOf<UnencodedIINData>().toEqualTypeOf<Readonly<UnencodedIINData>>();
    expectTypeOf<Birth>().toEqualTypeOf<Readonly<Birth>>();
    expectTypeOf<BINData>().toEqualTypeOf<Readonly<BINData>>();
    expectTypeOf<BINRegistration>().toEqualTypeOf<Readonly<BINRegistration>>();

    expectTypeOf<IINKind>().toEqualTypeOf<"encoded" | "foreign" | "undocumented">();
    expectTypeOf<IINBINErrorCode>().toEqualTypeOf<
      "INVALID_TYPE" | "INVALID_LENGTH" | "INVALID_CHARACTERS" | "INVALID_CHECKSUM"
    >();
  });
});
