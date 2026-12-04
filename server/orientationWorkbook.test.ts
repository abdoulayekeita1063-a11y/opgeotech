import { describe, expect, it } from "vitest";
import { alphaBetaToTrueOrientation } from "../client/src/pages/LoggingData";

describe("Coreorientationconversionsheet DIP_DDN", () => {
  it("matches the workbook's B/B reference rows after integer display rounding", () => {
    expect(
      alphaBetaToTrueOrientation("41", "66", "51", "83", {
        lineReference: "T",
        measuredCoreEnd: "B",
      })
    ).toEqual({
      dip: "45",
      dipDirection: "187",
    });
    expect(
      alphaBetaToTrueOrientation("60", "257", "50", "10", {
        lineReference: "T",
        measuredCoreEnd: "B",
      })
    ).toEqual({
      dip: "54",
      dipDirection: "227",
    });
    expect(alphaBetaToTrueOrientation("40", "190", "65", "360")).toEqual({
      dip: "26",
      dipDirection: "18",
    });
  });

  it("applies the workbook's T/B S adjustment", () => {
    expect(
      alphaBetaToTrueOrientation("41", "66", "51", "83", {
        lineReference: "T",
        measuredCoreEnd: "B",
      })
    ).toEqual({ dip: "45", dipDirection: "187" });
  });

  it("leaves incomplete or invalid text uncalculated", () => {
    expect(alphaBetaToTrueOrientation("", "66", "51", "83")).toEqual({
      dip: "",
      dipDirection: "",
    });
    expect(alphaBetaToTrueOrientation("91", "66", "51", "83")).toEqual({
      dip: "",
      dipDirection: "",
    });
  });
});
