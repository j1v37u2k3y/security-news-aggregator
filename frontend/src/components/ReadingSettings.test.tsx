import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ReadingSettings } from "./ReadingSettings";
import { ReadableModeProvider } from "../readable-mode/ReadableModeContext";

function renderPanel() {
  return render(
    <ReadableModeProvider>
      <ReadingSettings />
    </ReadableModeProvider>
  );
}

const root = () => document.documentElement;
const RM_ATTRS = ["data-rm", "data-rm-font", "data-rm-size", "data-rm-spacing", "data-rm-contrast"];

function clearRootAttrs() {
  for (const attr of RM_ATTRS) root().removeAttribute(attr);
}

describe("ReadingSettings", () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearRootAttrs();
  });

  afterEach(() => {
    clearRootAttrs();
  });

  it("starts collapsed and toggles aria-expanded", async () => {
    const user = userEvent.setup();
    renderPanel();

    const trigger = screen.getByRole("button", { name: /reading settings/i });
    expect(trigger).toHaveAttribute("aria-expanded", "false");

    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("group", { name: "Reading settings" })).toBeInTheDocument();
  });

  it("writes the expected data-rm-* attributes when options are chosen", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: /reading settings/i }));

    await user.click(screen.getByRole("radio", { name: "Atkinson Hyperlegible" }));
    expect(root()).toHaveAttribute("data-rm-font", "atkinson");

    await user.click(screen.getByRole("radio", { name: "125%" }));
    expect(root()).toHaveAttribute("data-rm-size", "125");

    await user.click(screen.getByRole("radio", { name: "Loose" }));
    expect(root()).toHaveAttribute("data-rm-spacing", "loose");

    await user.click(screen.getByRole("switch", { name: /high-contrast reading theme/i }));
    expect(root()).toHaveAttribute("data-rm-contrast", "on");

    // Any active option sets the mode marker.
    expect(root()).toHaveAttribute("data-rm", "on");
  });

  it("flips the bionic switch without setting a data attribute", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: /reading settings/i }));
    const bionic = screen.getByRole("switch", { name: /bionic reading/i });
    expect(bionic).toHaveAttribute("aria-checked", "false");

    await user.click(bionic);
    expect(bionic).toHaveAttribute("aria-checked", "true");
    // Bionic is a text transform, not an attribute — but it still activates mode.
    expect(root()).toHaveAttribute("data-rm", "on");
    expect(root()).not.toHaveAttribute("data-rm-bionic");
  });

  it("resets every option back to default", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: /reading settings/i }));
    await user.click(screen.getByRole("radio", { name: "OpenDyslexic" }));
    await user.click(screen.getByRole("switch", { name: /high-contrast reading theme/i }));
    expect(root()).toHaveAttribute("data-rm", "on");

    await user.click(screen.getByRole("button", { name: /reset to defaults/i }));

    expect(root()).not.toHaveAttribute("data-rm");
    expect(root()).not.toHaveAttribute("data-rm-font");
    expect(root()).not.toHaveAttribute("data-rm-contrast");
    expect(screen.getByRole("radio", { name: "Site default" })).toBeChecked();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    const user = userEvent.setup();
    renderPanel();

    const trigger = screen.getByRole("button", { name: /reading settings/i });
    await user.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("selects a radio with the keyboard", async () => {
    const user = userEvent.setup();
    renderPanel();

    await user.click(screen.getByRole("button", { name: /reading settings/i }));

    const siteDefault = screen.getByRole("radio", { name: "Site default" });
    siteDefault.focus();
    // Arrow key moves selection within the native radio group.
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: "Atkinson Hyperlegible" })).toBeChecked();
    expect(root()).toHaveAttribute("data-rm-font", "atkinson");
  });
});
