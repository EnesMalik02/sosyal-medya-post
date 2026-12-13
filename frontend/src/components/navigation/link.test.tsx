import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { navigate, normalizePath } from "@/lib/navigation";
import { Link } from "./link";

describe("Link and navigate", () => {
  const scrollIntoView = vi.fn();

  beforeEach(() => {
    Element.prototype.scrollIntoView = scrollIntoView;
    window.history.replaceState(null, "", "/");
  });

  afterEach(() => {
    scrollIntoView.mockReset();
    document.body.replaceChildren();
    window.history.replaceState(null, "", "/");
  });

  test("leaves an anchor on the same page to the browser", () => {
    render(<Link to="#contact">İletişim</Link>);
    const followed = fireEvent.click(screen.getByRole("link", { name: "İletişim" }));
    expect(followed).toBe(true);
    expect(window.location.pathname).toBe("/");
  });

  test("changes the page without a reload for another path", () => {
    render(<Link to="/legal/privacy">Gizlilik</Link>);
    const followed = fireEvent.click(screen.getByRole("link", { name: "Gizlilik" }));
    expect(followed).toBe(false);
    expect(window.location.pathname).toBe("/legal/privacy");
  });

  test("scrolls to the anchor after moving to another page", async () => {
    window.history.replaceState(null, "", "/legal/privacy");
    const section = document.createElement("section");
    section.id = "contact";
    document.body.append(section);
    navigate("/#contact");
    expect(window.location.pathname).toBe("/");
    expect(window.location.hash).toBe("#contact");
    await vi.waitFor(() => expect(scrollIntoView).toHaveBeenCalledOnce());
  });

  test("treats a trailing slash like the same path", () => {
    expect(normalizePath("/legal/privacy/")).toBe("/legal/privacy");
    expect(normalizePath("/admin/business//")).toBe("/admin/business");
    expect(normalizePath("/")).toBe("/");
  });
});
