// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { opensSearch } from "./hotkey";

const press = (key: string, target: EventTarget | null, mods: { ctrlKey?: boolean; metaKey?: boolean } = {}) => ({
  key,
  target,
  ctrlKey: mods.ctrlKey ?? false,
  metaKey: mods.metaKey ?? false,
});

describe("opensSearch", () => {
  // Sentry PROBLEMSOFLIFE-WEB-4/5/6: "e.target.closest is not a function" on the home page.
  it("does not throw when the key event is sent to the document or the window", () => {
    expect(opensSearch(press("/", document))).toBe(true);
    expect(opensSearch(press("/", window))).toBe(true);
    expect(opensSearch(press("/", null))).toBe(true);
    expect(opensSearch(press("a", document))).toBe(false);
  });

  it("does not throw for a text node target", () => {
    expect(opensSearch(press("/", document.createTextNode("x")))).toBe(true);
  });

  it("leaves / alone while typing in a field", () => {
    const form = document.createElement("form");
    const input = document.createElement("input");
    form.append(input);
    expect(opensSearch(press("/", input))).toBe(false);
    const editable = document.createElement("div");
    editable.setAttribute("contenteditable", "");
    const inside = document.createElement("span");
    editable.append(inside);
    expect(opensSearch(press("/", inside))).toBe(false);
  });

  it("opens on Ctrl K or Cmd K, even in a field", () => {
    const input = document.createElement("input");
    expect(opensSearch(press("k", input, { ctrlKey: true }))).toBe(true);
    expect(opensSearch(press("k", document, { metaKey: true }))).toBe(true);
    expect(opensSearch(press("k", document))).toBe(false);
  });
});
