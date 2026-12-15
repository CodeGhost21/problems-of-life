// @vitest-environment jsdom
import { expect, it } from "vitest";
import en from "@/shared/i18n/dictionaries/en.json";
import { render } from "@/shared/testing/render";
import { UpcomingDetail } from "./UpcomingDetail";

it("shows an official incomplete formalization with its full program and no submission form", async () => {
  const program = "from totum import *\n@theorem\ndef entire_goal():\n    return sorry('full goal')";
  const problem = { id: "goal-brain-tumours", title: "Beat brain tumours", topic: "physics" as const, summary: "The entire goal", waitingOn: "", link: "", program };
  const { container, unmount } = await render(<UpcomingDetail problem={problem} dict={en} locale="en" />);
  expect(container.textContent).toContain("Formalization incomplete");
  for (const line of program.split("\n")) expect(container.querySelector("pre")?.textContent).toContain(line);
  const raw = [...container.querySelectorAll<HTMLAnchorElement>("a")].find((a) => a.textContent === en.problem.program.raw);
  expect(new URL(raw!.href).pathname).toBe("/api/catalog/goal-brain-tumours/problem.totum.py");
  expect(container.querySelector("form")).toBeNull();
  expect(container.textContent).not.toContain(en.community.badge);
  unmount();
});
