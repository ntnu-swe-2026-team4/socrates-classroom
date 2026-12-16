import { implement } from "@orpc/server";
import { dialogueContract } from "@socrates/contract/orpc";
import { registerDialogueLookup } from "./lookup";
import type { DialogueContext } from "./ports";
import { registerDialogueSolo } from "./solo";
import { registerDialogueVoice } from "./voice";

export function createDialogueRouter() {
  const implementer = implement(dialogueContract).$context<DialogueContext>();
  return implementer.router({
    solo: registerDialogueSolo(implementer),
    lookup: registerDialogueLookup(implementer),
    voice: registerDialogueVoice(implementer),
  });
}

export type DialogueRouter = ReturnType<typeof createDialogueRouter>;
