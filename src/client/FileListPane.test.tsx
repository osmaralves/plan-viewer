import { afterEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileListPane, relativeTime } from "./FileListPane";

function mockFetch(payload: unknown) {
  return vi.fn().mockResolvedValue({
    ok: true,
    json: async () => payload,
  } as Response);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FileListPane", () => {
  it("renders files sorted by mtimeMs descending given an unsorted payload", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({
        directory: "/plans",
        files: [
          { name: "old.md", mtimeMs: 100 },
          { name: "newest.md", mtimeMs: 300 },
          { name: "middle.md", mtimeMs: 200 },
        ],
      }),
    );

    render(<FileListPane selectedName={null} onSelect={() => {}} />);

    const names = await screen.findAllByText(/\.md$/);
    expect(names.map((n) => n.textContent)).toEqual(["newest.md", "middle.md", "old.md"]);
  });

  it('shows "no directory configured" on the error payload', async () => {
    vi.stubGlobal("fetch", mockFetch({ error: "no-directory-configured" }));
    render(<FileListPane selectedName={null} onSelect={() => {}} />);
    await waitFor(() => expect(screen.getByText(/No directory configured/i)).toBeInTheDocument());
  });

  it('shows "no files found" on an empty list', async () => {
    vi.stubGlobal("fetch", mockFetch({ directory: "/plans", files: [] }));
    render(<FileListPane selectedName={null} onSelect={() => {}} />);
    await waitFor(() => expect(screen.getByText(/No files found/i)).toBeInTheDocument());
  });

  it("triggers selection with the file's name on click", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch({ directory: "/plans", files: [{ name: "auth.md", mtimeMs: 1 }] }),
    );
    const onSelect = vi.fn();
    render(<FileListPane selectedName={null} onSelect={onSelect} />);

    const entry = await screen.findByText("auth.md");
    await userEvent.click(entry);
    expect(onSelect).toHaveBeenCalledWith("auth.md");
  });
});

describe("relativeTime", () => {
  it("formats common intervals", () => {
    const now = 1_000_000_000_000;
    expect(relativeTime(now, now)).toBe("just now");
    expect(relativeTime(now - 60_000, now)).toBe("1 minute ago");
    expect(relativeTime(now - 2 * 3_600_000, now)).toBe("2 hours ago");
    expect(relativeTime(now - 3 * 86_400_000, now)).toBe("3 days ago");
  });
});
