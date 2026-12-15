import type { BranchConfig } from "./types";

/**
 * Demo branch. A generic district-level public service centre: no real agency is named
 * or implied as a partner. More branches can be added here (each gets its own Durable Object
 * and its own operator PIN).
 */
export const DEMO_BRANCH: BranchConfig = {
  id: "dsc-demo",
  name: "District Service Centre (Demo)",
  utcOffsetMinutes: 480,
  maxWaitingPerService: 150,
  services: [
    {
      id: "A",
      prefix: "A",
      name: "Licence & permit renewal",
      description: "Renew a licence, permit or registration document.",
      defaultServiceSec: 6 * 60,
    },
    {
      id: "B",
      prefix: "B",
      name: "Payments & bills",
      description: "Pay fines, fees, assessments and bills.",
      defaultServiceSec: 3 * 60,
    },
    {
      id: "C",
      prefix: "C",
      name: "General enquiries",
      description: "Questions, forms and document collection.",
      defaultServiceSec: 4 * 60,
    },
  ],
  counters: [
    { id: 1, name: "Counter 1", services: ["A"] },
    { id: 2, name: "Counter 2", services: ["A", "B"] },
    { id: 3, name: "Counter 3", services: ["B", "C"] },
    { id: 4, name: "Counter 4", services: ["C"] },
  ],
};

const BRANCHES: Record<string, BranchConfig> = {
  [DEMO_BRANCH.id]: DEMO_BRANCH,
};

export function getBranch(branchId: string): BranchConfig | undefined {
  return Object.hasOwn(BRANCHES, branchId) ? BRANCHES[branchId] : undefined;
}
