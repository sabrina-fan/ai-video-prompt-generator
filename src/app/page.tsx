import { ErrorBoundary } from "@/components/error-boundary";
import { PromptWizard } from "@/components/prompt-wizard";

export default function Home() {
  return (
    <ErrorBoundary>
      <PromptWizard />
    </ErrorBoundary>
  );
}
