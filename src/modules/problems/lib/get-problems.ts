import data from "@data/clean/problems.json";
import type { Problem } from "../types";

/** Every listed problem. Reads data/clean today; will read the problems/ folder once the Action exists. */
export async function getProblems(): Promise<Problem[]> {
  return data.problems as Problem[];
}
