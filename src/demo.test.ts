/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import html from "../demo/index.html?raw";

// Runs the script of demo/index.html against a minimal stand-in for the page.
const script = /<script[^>]*>([\s\S]*?)<\/script>/.exec(html)![1];

function openDemo() {
  const elements: Record<string, any> = {};
  const element = (id: string) =>
    (elements[id] ??= {
      value: "",
      textContent: "",
      classList: { add() {}, remove() {} },
      addEventListener(_event: string, listener: () => void) {
        this.listener = listener;
      },
    });
  new Function("document", "window", script)({ getElementById: element }, {});
  return (typed: string) => {
    element("input").value = typed;
    element("input").listener();
    return { error: element("error").textContent, shown: element("result-value").textContent };
  };
}

describe("demo page", () => {
  it("does not cut a paste at 12 characters: the browser would drop digits before the script runs", () => {
    const input = /<input[^>]*id="input"[^>]*>/.exec(html)![0];
    expect(input).not.toMatch(/maxlength/i);
  });

  it.each([" 780421334966", "780421334966\t", "780421 334966", "780 421 334 966", "780421\u00a0334966"])(
    "parses %j",
    (typed) => {
      expect(openDemo()(typed)).toEqual({ error: "", shown: "780421334966" });
    }
  );

  it("says how many digits a number that is too long or too short has", () => {
    expect(openDemo()("7804213349661").error).toBe("Expected 12 digits, got 13");
    expect(openDemo()("780421 33496").error).toBe("Expected 12 digits, got 11");
  });

  it("still refuses other characters, and shows nothing for spaces only", () => {
    expect(openDemo()("780421-34966").error).toBe("Value must contain only digits");
    expect(openDemo()("   ")).toEqual({ error: "", shown: "" });
  });
});
