// @vitest-environment jsdom
import { act } from "react";
import { afterEach, expect, it, vi } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, render, settle, type } from "@/shared/testing/render";
import { CodeViewer } from "./CodeViewer";
import type { CodeFile } from "./model";

const copy = en.codeViewer;

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

function files(): CodeFile[] {
  return [
    { path: "proof.totum.py", main: true, loader: vi.fn(async () => "def proof():\n    return helper()\n") },
    { path: "lib/helpers.totum.py", loader: vi.fn(async () => "x = 1\ny = 2\ndef helper():\n    return True\n") },
    { path: "lib/notes.txt", text: "helper notes" },
  ];
}

const tree = (c: HTMLElement) => [...c.querySelectorAll<HTMLElement>('[role="treeitem"]')];
const item = (c: HTMLElement, path: string) => c.querySelector<HTMLElement>(`[role="treeitem"][data-path="${path}"]`);

it("opens the main file first and fetches each other file only when it is opened", async () => {
  const list = files();
  const { container, unmount } = await render(<CodeViewer files={list} copy={copy} label="Proof" />);
  await settle();
  expect(container.querySelector("pre")?.dataset.file).toBe("proof.totum.py");
  expect(container.querySelector("pre")?.textContent).toContain("def proof():");
  expect(list[0].loader).toHaveBeenCalledTimes(1);
  expect(list[1].loader).not.toHaveBeenCalled();
  expect(item(container, "proof.totum.py")?.getAttribute("aria-selected")).toBe("true");
  expect(item(container, "proof.totum.py")?.textContent).toContain(copy.main);
  expect([...container.querySelectorAll('nav[aria-label="File path"] li')].map((li) => li.textContent)).toEqual(["proof.totum.py"]);

  await click(item(container, "lib/helpers.totum.py"));
  await settle();
  expect(list[1].loader).toHaveBeenCalledTimes(1);
  expect(container.querySelector("pre")?.dataset.file).toBe("lib/helpers.totum.py");
  expect([...container.querySelectorAll('nav[aria-label="File path"] li')].map((li) => li.textContent)).toEqual(["lib", "helpers.totum.py"]);
  expect([...container.querySelectorAll("[data-tab]")].map((t) => t.textContent)).toEqual(["proof.totum.py", "helpers.totum.py"]);
  // Opening it again does not fetch it again.
  await click(container.querySelector('[data-tab="proof.totum.py"]'));
  await click(container.querySelector('[data-tab="lib/helpers.totum.py"]'));
  expect(list[1].loader).toHaveBeenCalledTimes(1);
  unmount();
});

it("says when a file cannot be fetched, and fetches it again on retry", async () => {
  let fail = true;
  const loader = vi.fn(async () => {
    if (fail) throw new Error("http");
    return "ok = 1";
  });
  const { container, unmount } = await render(<CodeViewer files={[{ path: "a.py", loader }]} copy={copy} label="Proof" />);
  await settle();
  expect(container.querySelector('[role="alert"]')?.textContent).toContain(copy.error);
  fail = false;
  await click(container.querySelector('[role="alert"] button'));
  await settle();
  expect(container.querySelector("pre")?.textContent).toContain("ok = 1");
  expect(loader).toHaveBeenCalledTimes(2);
  unmount();
});

it("collapses folders and moves through the tree from the keyboard", async () => {
  const { container, unmount } = await render(<CodeViewer files={files()} copy={copy} label="Proof" />);
  await settle();
  expect(tree(container).map((t) => t.dataset.path)).toEqual(["lib", "lib/helpers.totum.py", "lib/notes.txt", "proof.totum.py"]);
  const key = async (target: HTMLElement, k: string) =>
    act(async () => {
      target.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    });
  const lib = item(container, "lib")!;
  await act(async () => lib.focus());
  await key(lib, "ArrowLeft");
  expect(lib.getAttribute("aria-expanded")).toBe("false");
  expect(tree(container).map((t) => t.dataset.path)).toEqual(["lib", "proof.totum.py"]);
  await key(lib, "ArrowRight");
  expect(lib.getAttribute("aria-expanded")).toBe("true");
  await key(lib, "ArrowDown");
  expect(document.activeElement).toBe(item(container, "lib/helpers.totum.py"));
  await key(document.activeElement as HTMLElement, "Enter");
  await settle();
  expect(container.querySelector("pre")?.dataset.file).toBe("lib/helpers.totum.py");
  await key(document.activeElement as HTMLElement, "ArrowLeft");
  expect(document.activeElement).toBe(lib);
  expect(container.querySelector('[role="tree"] [tabindex="0"]')).toBe(lib);
  unmount();
});

it("searches every file, fetching those not yet opened, and jumps to a hit's line", async () => {
  const list = files();
  const { container, unmount } = await render(<CodeViewer files={list} copy={copy} label="Proof" deepLink />);
  await settle();
  await click([...container.querySelectorAll('[role="tab"]')].find((t) => t.textContent === copy.search) ?? null);
  await type(container.querySelector('input[type="search"]'), "HELPER");
  await settle();
  expect(list[1].loader).toHaveBeenCalledTimes(1);
  const hits = [...container.querySelectorAll<HTMLElement>("[data-hit]")].map((h) => h.dataset.hit);
  expect(hits).toEqual(["proof.totum.py:2", "lib/helpers.totum.py:3", "lib/notes.txt:1"]);
  expect(container.textContent).toContain(copy.results.replace("{count}", "3"));
  expect(container.querySelector('[data-hit="lib/helpers.totum.py:3"] mark')?.textContent).toBe("helper");

  await click(container.querySelector('[data-hit="lib/helpers.totum.py:3"]'));
  await settle();
  expect(container.querySelector("pre")?.dataset.file).toBe("lib/helpers.totum.py");
  expect(container.querySelector('[data-row="3"]')?.className).toContain("bg-litmus-soft");
  expect(window.location.hash).toBe("#file=lib/helpers.totum.py&L=3");

  await type(container.querySelector('input[type="search"]'), "nothing like it");
  expect(container.textContent).toContain(copy.noResults);
  unmount();
});

it("opens the file and line a #file= link names, and follows later hash changes", async () => {
  window.history.replaceState(null, "", "/problems/mug#file=lib/helpers.totum.py&L=4");
  const list = files();
  const { container, unmount } = await render(<CodeViewer files={list} copy={copy} label="Proof" deepLink />);
  await settle();
  expect(container.querySelector("pre")?.dataset.file).toBe("lib/helpers.totum.py");
  expect(container.querySelector('[data-row="4"]')?.className).toContain("bg-litmus-soft");
  expect(list[0].loader).not.toHaveBeenCalled();

  await act(async () => {
    window.history.replaceState(null, "", "#file=proof.totum.py&L=1");
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  await settle();
  expect(container.querySelector("pre")?.dataset.file).toBe("proof.totum.py");
  expect(container.querySelector('[data-row="1"]')?.className).toContain("bg-litmus-soft");

  // Clicking a line number links to that line.
  await click(container.querySelector('[data-line="2"]'));
  expect(window.location.hash).toBe("#file=proof.totum.py&L=2");
  unmount();
});

it("ignores a hash for a file it does not have, and a viewer without deepLink never reads it", async () => {
  window.history.replaceState(null, "", "/#file=elsewhere.py&L=2");
  let r = await render(<CodeViewer files={files()} copy={copy} label="Proof" deepLink />);
  await settle();
  expect(r.container.querySelector("pre")?.dataset.file).toBe("proof.totum.py");
  r.unmount();
  window.history.replaceState(null, "", "/#file=lib/notes.txt");
  r = await render(<CodeViewer files={files()} copy={copy} label="Proof" />);
  await settle();
  expect(r.container.querySelector("pre")?.dataset.file).toBe("proof.totum.py");
  r.unmount();
});

it("hides the explorer for one file, expands to fill the window, and closes tabs", async () => {
  const one = await render(<CodeViewer files={[{ path: "a.py", text: "a = 1" }]} copy={copy} label="Proof" />);
  expect(one.container.querySelector("aside")?.className).toContain("md:hidden");
  await click(one.container.querySelector(`[aria-label="${copy.showExplorer}"]`));
  expect(one.container.querySelector("aside")?.className).toContain("md:flex");
  await click(one.container.querySelector(`[aria-label="${copy.expand}"]`));
  expect(one.container.querySelector("[data-code-viewer]")?.className).toContain("fixed inset-0");
  await act(async () => {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
  });
  expect(one.container.querySelector("[data-code-viewer]")?.className).not.toContain("fixed");
  one.unmount();

  const many = await render(<CodeViewer files={files()} copy={copy} label="Proof" />);
  await settle();
  await click(item(many.container, "lib/notes.txt"));
  await click(many.container.querySelector(`[aria-label="${copy.close.replace("{name}", "notes.txt")}"]`));
  expect([...many.container.querySelectorAll("[data-tab]")].map((t) => t.textContent)).toEqual(["proof.totum.py"]);
  expect(many.container.querySelector("pre")?.dataset.file).toBe("proof.totum.py");
  many.unmount();
});
