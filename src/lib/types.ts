export const ROLES = ["Creator", "Reviewer"] as const;
export type Role = (typeof ROLES)[number];

export const STATUSES = ["Draft", "Submitted", "Approved", "Rejected", "Cancelled"] as const;
export type Status = (typeof STATUSES)[number];

export const ACTIONS = ["submit", "approve", "reject", "cancel"] as const;
export type Action = (typeof ACTIONS)[number];

export interface User {
  id: string;
  name: string;
  role: Role;
}

export interface RequestItem {
  id: string;
  title: string;
  description: string;
  status: Status;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}
