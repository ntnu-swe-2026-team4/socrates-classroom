import { authContract } from "./contract/auth";
import { classroomContract } from "./contract/classroom";
import { dialogueContract } from "./contract/dialogue";
import { metaContract } from "./contract/meta";

export * from "./base";
export * from "./context";
export * from "./errors";
export { dialogueContract, type DialogueContract } from "./contract/dialogue";
export { classroomContract, type ClassroomContract } from "./contract/classroom";
export { authContract, type AuthContract } from "./contract/auth";
export { metaContract, type MetaContract } from "./contract/meta";

export const appContract = {
  ...authContract,
  ...classroomContract,
  ...dialogueContract,
  ...metaContract,
} as const;

export type AppContract = typeof appContract;
