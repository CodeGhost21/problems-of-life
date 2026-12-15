import { expect, test } from "vitest";
import { topFormalizers } from "./formalizers";

test("ranks by formalizations, drops people with none, and gives 10 points each", () => {
  const rows = topFormalizers([{ handle: "b", formalized: 1 }, { handle: "a", formalized: 3 }, { handle: "c", formalized: 0 }, { handle: "d", formalized: 1 }]);
  expect(rows).toEqual([
    { handle: "a", problems: 3, points: 30 },
    { handle: "b", problems: 1, points: 10 },
    { handle: "d", problems: 1, points: 10 },
  ]);
});
