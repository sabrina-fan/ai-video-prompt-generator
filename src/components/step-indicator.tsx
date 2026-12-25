"use client";

export interface Step {
  id: number;
  title: string;
  icon: string;
}

export function StepIndicator({
  steps,
  currentStep,
  onStepClick,
}: {
  steps: Step[];
  currentStep: number;
  onStepClick: (step: number) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      {steps.map((step, index) => {
        const isCurrent = index === currentStep;
        const isCompleted = index < currentStep;
        return (
          <div key={step.id} className="flex items-center gap-1">
            <button
              onClick={() => onStepClick(index)}
              disabled={index > currentStep}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                isCurrent
                  ? "bg-amber-500/15 text-amber-400"
                  : isCompleted
                    ? "cursor-pointer text-emerald-400/80 hover:bg-white/5"
                    : "cursor-not-allowed text-slate-500"
              }`}
            >
              <span className="text-sm">{step.icon}</span>
              <span className="hidden sm:inline">{step.title}</span>
            </button>
            {index < steps.length - 1 && (
              <div
                className={`h-px w-4 ${isCompleted ? "bg-emerald-400/30" : "bg-white/10"}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
