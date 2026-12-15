// @vitest-environment jsdom
import { expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { click, render, type } from "@/shared/testing/render";
import { PointsModel } from "./PointsModel";

it("shows the shared pool and how the next reducer changes the share", async () => {
  const { container, unmount } = await render(<PointsModel copy={en.leaderboard.pointsModel} locale="en" tiers={[]} starMultiplier={0} />);
  const section = [...container.querySelectorAll("section")].at(-1)!;
  const amounts = () => [...section.querySelectorAll("dd")].map((amount) => amount.textContent);
  const [budget, reducers] = section.querySelectorAll("input");

  expect(section.querySelector("h3")?.textContent).toBe("Points for submitting a reduction");
  expect(section.textContent).toContain(en.leaderboard.pointsModel.reductionExample);
  expect(amounts()).toEqual(["1,500", "5", "5"]);
  await type(reducers, "2000");
  expect(amounts()).toEqual(["10,000", "5", "4.99–5"]);
  await type(reducers, "2500");
  expect(amounts()).toEqual(["10,000", "4", "3.99–4"]);
  await type(budget, "1000");
  await type(reducers, "25");
  expect(amounts()).toEqual(["100", "4", "3.84–3.85"]);
  await type(reducers, "0");
  expect(amounts()).toEqual(["0", "0", "5"]);
  expect(container.querySelector('a[href="/points-model.md"]')).not.toBeNull();
  unmount();
});

it("updates the impact estimate and uses it for the proof and reduction calculators", async () => {
  const { container, unmount } = await render(<PointsModel copy={en.leaderboard.pointsModel} locale="en" tiers={[]} starMultiplier={1.5} />);
  const [reach, proof, budget] = container.querySelectorAll("input");
  const amounts = () => [...container.querySelectorAll("dd")].map((amount) => amount.textContent);
  try {
    expect(amounts().slice(0, 3)).toEqual(["100,000", "100,000", "1×"]);
    await type(reach, "100000000");
    expect(amounts().slice(0, 3)).toEqual(["1,000,000", "1,000,000", "1×"]);
    expect(budget.value).toBe("1000000");
    await type(proof, "10000");
    await click(container.querySelector("button[aria-pressed]"));
    expect(amounts().slice(0, 3)).toEqual(["1,000,000", "15,000", "1.5×"]);
  } finally {
    unmount();
  }
});
