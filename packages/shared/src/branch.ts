/** Demo branch — generic District Service Centre (no real agency names). */
export const DEFAULT_BRANCH_ID = "district-demo";

export const DEFAULT_BRANCH_NAME = "District Service Centre";

export interface ServiceTypeDef {
  id: string;
  prefix: string;
  name: string;
}

export interface CounterDef {
  id: string;
  label: string;
  serviceTypeId: string;
}

export const DEMO_SERVICE_TYPES: ServiceTypeDef[] = [
  { id: "licence", prefix: "A", name: "Licence & permit renewal" },
  { id: "payment", prefix: "B", name: "Payments & fees" },
  { id: "enquiry", prefix: "C", name: "General enquiries" },
];

export const DEMO_COUNTERS: CounterDef[] = [
  { id: "c1", label: "Counter 1", serviceTypeId: "licence" },
  { id: "c2", label: "Counter 2", serviceTypeId: "licence" },
  { id: "c3", label: "Counter 3", serviceTypeId: "payment" },
  { id: "c4", label: "Counter 4", serviceTypeId: "enquiry" },
];

/** Human ticket label, e.g. A012 */
export function formatTicketDisplay(prefix: string, seq: number): string {
  return `${prefix}${String(seq).padStart(3, "0")}`;
}

export function serviceTypeById(types: ServiceTypeDef[], id: string): ServiceTypeDef | undefined {
  return types.find((t) => t.id === id);
}
