import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { App } from "./App";

afterEach(() => {
  vi.restoreAllMocks();
});

function stubApi() {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
  vi.stubGlobal(
    "fetch",
    vi.fn((input: string) => {
      if (input === "/api/files") {
        return Promise.resolve({
          ok: true,
          json: async () => ({ directory: "/plans", files: [{ name: "a.md", mtimeMs: 5 }] }),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ name: "a.md", mtimeMs: 5, markdown: "# Doc A\n\ncontent" }),
      } as Response);
    }),
  );
}

describe("App shell", () => {
  it("renders the three panes and opens a selected file", async () => {
    stubApi();
    render(<App />);

    expect(screen.getByText("Plan Viewer")).toBeInTheDocument();
    expect(screen.getByText(/No comments yet/i)).toBeInTheDocument();

    const file = await screen.findByText("a.md");
    await userEvent.click(file);
    await waitFor(() => expect(screen.getByText("Doc A")).toBeInTheDocument());
  });

  it("cycles the theme toggle", async () => {
    stubApi();
    render(<App />);
    const toggle = screen.getByRole("button", { name: /Theme:/i });
    expect(toggle).toHaveTextContent("System");
    await userEvent.click(toggle);
    expect(toggle).toHaveTextContent("Light");
  });
});
