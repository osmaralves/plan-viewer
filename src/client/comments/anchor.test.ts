import { describe, expect, it } from "vitest";
import {
  captureAnchor,
  findOccurrenceIndex,
  headingTextOf,
  nearestSection,
  occurrenceOf,
} from "./anchor";

const THREE = "Call the API. Then the API again. Finally the API once more.";

describe("occurrenceOf", () => {
  it("maps each of three 'the API' selections to occurrence 0/1/2", () => {
    const first = THREE.indexOf("the API");
    const second = THREE.indexOf("the API", first + 1);
    const third = THREE.indexOf("the API", second + 1);

    expect(occurrenceOf(THREE, "the API", first)).toBe(0);
    expect(occurrenceOf(THREE, "the API", second)).toBe(1);
    expect(occurrenceOf(THREE, "the API", third)).toBe(2);
  });

  it("returns 0 for an empty quote", () => {
    expect(occurrenceOf(THREE, "", 10)).toBe(0);
  });
});

describe("findOccurrenceIndex", () => {
  it("returns the matching index for each occurrence", () => {
    const first = THREE.indexOf("the API");
    const second = THREE.indexOf("the API", first + 1);
    const third = THREE.indexOf("the API", second + 1);

    expect(findOccurrenceIndex(THREE, "the API", 0)).toBe(first);
    expect(findOccurrenceIndex(THREE, "the API", 1)).toBe(second);
    expect(findOccurrenceIndex(THREE, "the API", 2)).toBe(third);
  });

  it("round-trips occurrenceOf for every match", () => {
    for (let occ = 0; occ < 3; occ++) {
      const idx = findOccurrenceIndex(THREE, "the API", occ)!;
      expect(occurrenceOf(THREE, "the API", idx)).toBe(occ);
    }
  });

  it("returns null on a re-anchor miss (quote absent or occurrence too high)", () => {
    expect(findOccurrenceIndex(THREE, "missing text", 0)).toBeNull();
    expect(findOccurrenceIndex(THREE, "the API", 3)).toBeNull();
    expect(findOccurrenceIndex(THREE, "", 0)).toBeNull();
  });
});

function buildDoc(html: string): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.appendChild(root);
  return root;
}

describe("nearestSection / headingTextOf", () => {
  it("resolves the enclosing section and its heading text", () => {
    const root = buildDoc(
      `<section data-heading="intro"><h2>Intro</h2><p id="p">hello world</p></section>`,
    );
    const p = root.querySelector("p")!;
    const section = nearestSection(p.firstChild, root);
    expect(section).not.toBeNull();
    expect(headingTextOf(section!)).toBe("Intro");
  });

  it("returns null when the node is outside any section", () => {
    const root = buildDoc(`<p id="loose">no section</p>`);
    expect(nearestSection(root.querySelector("#loose"), root)).toBeNull();
  });
});

describe("captureAnchor", () => {
  it("captures heading, exact quote, and occurrence from a Range", () => {
    const root = buildDoc(
      `<section data-heading="s"><h2>Section</h2><p id="p">use the API and the API</p></section>`,
    );
    const text = root.querySelector("p")!.firstChild as Text;
    // Select the second "the API".
    const start = text.data.indexOf("the API", text.data.indexOf("the API") + 1);
    const range = document.createRange();
    range.setStart(text, start);
    range.setEnd(text, start + "the API".length);

    const anchor = captureAnchor(range, root);
    expect(anchor).toEqual({ heading: "Section", quote: "the API", occurrence: 1 });
  });

  it("returns null for a whitespace-only selection", () => {
    const root = buildDoc(`<section data-heading="s"><h2>S</h2><p id="p">   </p></section>`);
    const text = root.querySelector("p")!.firstChild as Text;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 3);
    expect(captureAnchor(range, root)).toBeNull();
  });
});
