import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/Legal";
import { TERMS_DOC } from "@/lib/legal";

export const Route = createFileRoute("/terms")({
  component: () => <LegalPage doc={TERMS_DOC} />,
});
