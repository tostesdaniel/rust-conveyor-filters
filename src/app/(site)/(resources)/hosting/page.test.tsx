// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pineConfig } from "@/config/pine";

import { hostingCopy } from "./content";
import HostingPage, { metadata } from "./page";

// These tests cover the two things the /hosting affiliate page must always
// hold: the affiliate contract (a sponsored link to Pine) and the page staying
// indexable with on-topic metadata.
vi.stubGlobal("matchMedia", () => ({
  matches: false,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}));

describe("/hosting page", () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });

  it("sends every rent button to Pine's order form with our affiliate ID", () => {
    render(<HostingPage />);
    const buttons = screen.getAllByRole("link", { name: /^rent/i });
    expect(buttons).toHaveLength(5);
    for (const button of buttons) {
      const url = new URL(button.getAttribute("href")!);
      expect(url.href).toBe(pineConfig.rustOrderUrl);
      expect(url.searchParams.get("aff")).toBe("1249");
      expect(button).toHaveAttribute("rel", "sponsored noopener");
    }
  });

  it("carries a plain affiliate disclosure", () => {
    render(<HostingPage />);
    expect(screen.getByText(hostingCopy.disclosure)).toBeInTheDocument();
  });

  it("renders the FAQ and emits matching FAQPage structured data", () => {
    const { container } = render(<HostingPage />);

    // Every authored FAQ question is on the page for readers...
    for (const { q } of hostingCopy.faq) {
      expect(screen.getByText(q)).toBeInTheDocument();
    }

    // ...and mirrored as FAQPage JSON-LD so it can earn rich results / AI cites.
    const ldScripts = container.querySelectorAll(
      'script[type="application/ld+json"]',
    );
    const faq = [...ldScripts]
      .map((s) => JSON.parse(s.textContent ?? "{}"))
      .find((data) => data["@type"] === "FAQPage");

    expect(faq).toBeDefined();
    expect(faq.mainEntity).toHaveLength(hostingCopy.faq.length);
    expect(faq.mainEntity[0]).toMatchObject({
      "@type": "Question",
      name: hostingCopy.faq[0].q,
      acceptedAnswer: { "@type": "Answer", text: hostingCopy.faq[0].a },
    });
  });

  it("is indexable with on-topic hosting metadata", () => {
    expect(metadata.title).toBeTruthy();
    expect(metadata.description).toBeTruthy();
    expect(metadata.alternates?.canonical).toBe("/hosting");
    // Not opted out of indexing.
    expect(metadata.robots).toBeUndefined();
  });
});
