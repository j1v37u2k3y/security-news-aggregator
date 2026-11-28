import { describe, it, expect, beforeEach } from "vitest";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { BionicText } from "./BionicText";
import { ReadableModeProvider } from "./ReadableModeContext";
import { RM_STORAGE_KEY } from "./types";

function renderInProvider(node: ReactNode) {
  return render(<ReadableModeProvider>{node}</ReadableModeProvider>);
}

describe("BionicText", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("renders the raw text unchanged when bionic is off (default)", () => {
    const { container } = renderInProvider(<BionicText text="active exploitation" />);
    expect(container.textContent).toBe("active exploitation");
    expect(container.querySelector("b")).toBeNull();
  });

  it("bolds word prefixes when bionic is on, losslessly", () => {
    window.localStorage.setItem(
      RM_STORAGE_KEY,
      JSON.stringify({ font: "default", size: 100, spacing: "normal", contrast: false, bionic: true })
    );
    const { container } = renderInProvider(<BionicText text="active exploitation" />);

    // Visible text is unchanged — the transform only re-weights, never rewrites.
    expect(container.textContent).toBe("active exploitation");

    // Each word contributes a bold prefix: "active" (6) → 3, "exploitation" (12) → 5.
    const bolds = Array.from(container.querySelectorAll("b.rm-bionic")).map((b) => b.textContent);
    expect(bolds).toEqual(["act", "explo"]);
  });
});
