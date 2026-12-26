import { authContract } from "./contract/auth";
import { classroomContract } from "./contract/classroom";
import { dialogueContract } from "./contract/dialogue";
import { metaContract } from "./contract/meta";

export const appContract = {
  ...authContract,
  ...classroomContract,
  ...dialogueContract,
  ...metaContract,
} as const;

export type AppContract = typeof appContract;
