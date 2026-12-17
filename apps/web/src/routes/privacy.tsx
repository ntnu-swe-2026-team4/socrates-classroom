import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/Legal";
import { PRIVACY_DOC } from "@/lib/legal";

export const Route = createFileRoute("/privacy")({
  component: () => <LegalPage doc={PRIVACY_DOC} />,
});
