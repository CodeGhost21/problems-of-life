// @vitest-environment jsdom
import { expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render, type } from "@/shared/testing/render";
import { PointsModel } from "./PointsModel";

it("shows the shared pool and how the next reducer changes the share", async () => {
  const { container, unmount } = await render(<PointsModel copy={en.leaderboard.pointsModel} locale="en" />);
  const amounts = () => [...container.querySelectorAll("dd")].map((amount) => amount.textContent);
  const [budget, reducers] = container.querySelectorAll("input");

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
