import { implement } from "@orpc/server";
import { dialogueContract, type RestContext } from "@socrates/contract/orpc";
import type { DialoguePorts } from "./ports";
import { registerDialogueSolo } from "./solo";
import { registerDialogueLookup } from "./lookup";
import { registerDialogueVoice } from "./voice";

/**
 * Transport-agnostic dialogue handlers. Each register function returns the
 * implemented procedures it attached handlers to; the composition root
 * assembles them into the router the OpenAPIHandler serves.
 */
export function dialogueRouter(ports: DialoguePorts, context: RestContext) {
  const implementer = implement(dialogueContract).$context<RestContext>();
  const solo = registerDialogueSolo(implementer, ports, context);
  const lookup = registerDialogueLookup(implementer, ports, context);
  const voice = registerDialogueVoice(implementer, ports, context);
  return implementer.router({
    solo: {
      guest: {
        get: solo.get as Parameters<Parameters<(typeof implementer.solo.guest.get)["handler"]>[0]>[0] extends never
          ? never
          : typeof solo.get & typeof implementer.solo.guest.get,
        start: solo.start as typeof solo.start & typeof implementer.solo.guest.start,
      },
      threads: {
        list: solo.threads.list as typeof solo.threads.list & typeof implementer.solo.threads.list,
        create: solo.threads.create as typeof solo.threads.create & typeof implementer.solo.threads.create,
        find: solo.threads.find as typeof solo.threads.find & typeof implementer.solo.threads.find,
        rename: solo.threads.rename as typeof solo.threads.rename & typeof implementer.solo.threads.rename,
        remove: solo.threads.remove as typeof solo.threads.remove & typeof implementer.solo.threads.remove,
      },
    },
    lookup: { explain: lookup.explain },
    voice: {
      stt: voice.stt,
      tts: voice.tts,
    },
  });
}

export type DialogueRouter = ReturnType<typeof dialogueRouter>;
