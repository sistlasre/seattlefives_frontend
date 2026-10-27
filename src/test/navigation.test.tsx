import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import SiteHeader from "@/components/SiteHeader";

describe("responsive site navigation", () => {
  it("toggles the menu and dismisses with Escape, restoring focus", () => {
    render(<MemoryRouter><SiteHeader /></MemoryRouter>);
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    const navigation = screen.getByRole("navigation");
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveAttribute("aria-controls", navigation.id);
    expect(navigation).toHaveClass("hidden", "md:flex");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(navigation).not.toHaveClass("hidden");
    const draft = screen.getByRole("link", { name: "Draft Central" });
    draft.focus();
    fireEvent.keyDown(draft, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(toggle).toHaveFocus();
    fireEvent.click(toggle);
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
  });

  it("closes after navigation and highlights the active destination", () => {
    render(<MemoryRouter><SiteHeader /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Leagues & Tournaments" })).toHaveAttribute("aria-current", "page");
    const toggle = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("link", { name: "Draft Central" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Draft Central" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(toggle);
    fireEvent.click(screen.getByRole("link", { name: "Seattle Fives home" }));
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("link", { name: "Leagues & Tournaments" })).toHaveAttribute("aria-current", "page");
  });
});
