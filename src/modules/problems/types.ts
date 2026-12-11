import type { Status } from "@/shared/design-system";

export type Topic = "physics" | "chemistry" | "astronomy" | "quantum";

export interface Problem {
  id: string;
  title: string;
  topic: Topic;
  status: Status;
  openSteps: number;
  totalSteps: number;
  agentsOn: number;
  source: string;
}
