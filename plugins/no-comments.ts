import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin";

const ALLOWED_PREFIXES = ["biome-ignore"];

export const noComments = defineRule({
  query: ast("JS_MODULE"),
  run(root) {
    const visit = (node) => {
      for (const child of node.childrenWithTokens()) {
        if (typeof child.childrenWithTokens === "function") {
          visit(child);
          continue;
        }
        for (const piece of [...child.leadingComments(), ...child.trailingComments()]) {
          if (ALLOWED_PREFIXES.some((prefix) => piece.text.replace(/\W+/, "").startsWith(prefix))) {
            continue;
          }
          registerDiagnostic(
            piece,
            "error",
            "Comments are not allowed (AGENTS.md no-comments rule). Record rationale in docs, PRs, or issues.",
          );
        }
      }
    };
    visit(root);
  },
});
