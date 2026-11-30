import type { Ai } from "@cloudflare/workers-types";
import type { WebsearchPort } from "./index";

export function websearchPortOf(ai: Ai): WebsearchPort {
  return {
    websearch: (options) => ai.websearch(options),
    toMarkdown: (doc) => ai.toMarkdown(doc),
  };
}
