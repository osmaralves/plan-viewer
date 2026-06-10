import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { nextTheme, resolveTheme, THEME_STORAGE_KEY, useTheme } from "./theme";

function ThemeProbe() {
  const { theme, toggleTheme } = useTheme();
  return (
    <button type="button" onClick={toggleTheme}>
      {theme}
    </button>
  );
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  // jsdom lacks matchMedia; provide a "light" preference.
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("theme helpers", () => {
  it("cycles light → dark → system → light", () => {
    expect(nextTheme("light")).toBe("dark");
    expect(nextTheme("dark")).toBe("system");
    expect(nextTheme("system")).toBe("light");
  });

  it("resolves system using prefers-color-scheme", () => {
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme("system")).toBe("light");
  });
});

describe("useTheme", () => {
  it("defaults to system and toggles + persists through the cycle", async () => {
    render(<ThemeProbe />);
    const button = screen.getByRole("button");

    expect(button).toHaveTextContent("system");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");

    await userEvent.click(button);
    expect(button).toHaveTextContent("light");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");

    await userEvent.click(button);
    expect(button).toHaveTextContent("dark");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");

    await userEvent.click(button);
    expect(button).toHaveTextContent("system");
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
  });
});
