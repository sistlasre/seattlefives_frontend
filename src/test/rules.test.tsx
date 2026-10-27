import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Markdown } from "@/components/Markdown";
import SiteHeader from "@/components/SiteHeader";
import RulesPage from "@/pages/RulesPage";
import { API_URL } from "@/lib/api";
import type { RulesPage as RulesPageData } from "@/lib/types";
import { jsonResponse } from "./fixtures";

const page: RulesPageData = {
  title: "Seattle Fives rules", description: "# Before you play\n\n**Have fun** and *play fair*.", version: 2,
  sections: [
    { id: "gear", title: "Equipment", description: "- Flags\n- Cleats" },
    { id: "scoring", title: "Scoring", description: "| Play | Points |\n| --- | --- |\n| Touchdown | 6 |" },
  ],
};

describe("public rules page", () => {
  it("loads public rules without authentication and renders Markdown in saved order", async () => {
    const fetcher = vi.fn().mockResolvedValue(jsonResponse(page));
    vi.stubGlobal("fetch", fetcher);
    render(<RulesPage />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading");
    await screen.findByRole("heading", { name: page.title });
    expect(screen.getByText("Have fun").tagName).toBe("STRONG");
    expect(screen.getByText("play fair").tagName).toBe("EM");
    const sections = screen.getAllByRole("region");
    expect(sections.map(s => within(s).getByRole("heading").textContent)).toEqual(["Equipment", "Scoring"]);
    expect(within(sections[0]).getAllByRole("listitem")).toHaveLength(2);
    expect(within(sections[1]).getByRole("table")).toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledWith(`${API_URL}/rules`, expect.objectContaining({
      method: "GET", headers: { Accept: "application/json" }, credentials: "omit",
    }));
  });

  it("shows a helpful empty state before rules are published", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ title: "Rules", description: "", sections: [], version: 0 })));
    render(<RulesPage />);
    expect(await screen.findByText(/Rules will be posted here soon/)).toBeInTheDocument();
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
  });

  it("renders a description-only page without an empty-state message", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse({ ...page, sections: [] })));
    render(<RulesPage />);
    await screen.findByText("Have fun");
    expect(screen.queryByText(/Rules will be posted here soon/)).not.toBeInTheDocument();
  });

  it("retries failed reads", async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(jsonResponse(page));
    vi.stubGlobal("fetch", fetcher);
    render(<RulesPage />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Unable to reach the server");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByRole("heading", { name: page.title });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("links to rules in the main navigation and closes the mobile menu", () => {
    render(<MemoryRouter initialEntries={["/rules"]}><SiteHeader /></MemoryRouter>);
    const link = screen.getByRole("link", { name: "Rules" });
    expect(link).toHaveAttribute("href", "/rules");
    expect(link).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    fireEvent.click(link);
    expect(screen.getByRole("button", { name: "Open navigation" })).toHaveAttribute("aria-expanded", "false");
  });

  it("supports code, quotes and task lists while blocking HTML and executable URLs", () => {
    const { container } = render(<Markdown>{'## Markdown heading\n\n> Quote\n\n1. First\n2. Second\n\n~~Removed~~ and `inline`\n\n```js\nconst x = 1;\n```\n\n- [x] Ready\n\n[Safe](https://example.com)\n\n[Bad](javascript:alert%281%29)\n\n[Data](data:text/html,test)\n\n![Unsafe](javascript:alert%281%29)\n\n<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>'}</Markdown>);
    expect(screen.getByRole("heading", { name: "Markdown heading" })).toBeInTheDocument();
    expect(screen.getByText("Removed").tagName).toBe("DEL");
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(container.querySelector("blockquote")).toHaveTextContent("Quote");
    expect(container.querySelector("pre code")).toHaveTextContent("const x = 1;");
    expect(screen.getByRole("link", { name: "Safe" })).toHaveAttribute("href", "https://example.com");
    expect(container.querySelector('a[href^="javascript:"],a[href^="data:"],img[src^="javascript:"],script,[onerror]')).toBeNull();
  });
});
