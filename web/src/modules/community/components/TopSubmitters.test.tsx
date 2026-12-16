// @vitest-environment jsdom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, render } from "@/shared/testing/render";
import type { BoardWindow } from "../lib/top-submitters";
import { TopSubmitters } from "./TopSubmitters";

afterEach(() => {
  document.body.innerHTML = "";
});

function Board() {
  const [window, setWindow] = useState<BoardWindow>("24h");
  return <TopSubmitters copy={en.submit.board} locale="en" rows={[]} empty={en.community.window.empty} time={{ window, onWindow: setWindow, copy: en.community.window }} />;
}

describe("TopSubmitters time range", () => {
  it("opens on 24 hours, says so when nobody is in range, and switches on a click", async () => {
    const { container } = await render(<Board />);
    const pressed = () => [...container.querySelectorAll("button[aria-pressed=true]")].map((b) => b.textContent);
    expect(pressed()).toEqual([en.community.window["24h"]]);
    expect(container.textContent).toContain(en.community.window.empty);
    const week = [...container.querySelectorAll("button")].find((b) => b.textContent === en.community.window["7d"]);
    await click(week ?? null);
    expect(pressed()).toEqual([en.community.window["7d"]]);
  });
});
