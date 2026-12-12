/**
 * "A typical visit": the five-step model of a patient encounter.
 */
import { PHASES } from '@/mining/activities';

const STEPS = [
  { label: 'Patient\ncheck-in', color: PHASES.intake.color },
  { label: 'Patient seen by\nclinical team', color: PHASES.team.color },
  { label: 'Team presents\nto attending', color: PHASES.handoff.color },
  { label: 'Patient seen by\nattending and team', color: PHASES.attending.color },
  { label: 'Patient\ncheck-out', color: PHASES.intake.color },
];

export function WorkflowChevron() {
  return (
    <ol className="flex w-full items-stretch" style={{ height: 56 }}>
      {STEPS.map((step, i) => (
        <li key={step.label} className="relative flex flex-1 items-center justify-center">
          <svg viewBox="0 0 200 60" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden>
            <polygon
              points={
                i === 0
                  ? '0,0 184,0 198,30 184,60 0,60'
                  : i === STEPS.length - 1
                    ? '2,0 200,0 200,60 2,60 16,30'
                    : '2,0 184,0 198,30 184,60 2,60 16,30'
              }
              fill={step.color}
            />
          </svg>
          <span className="relative whitespace-pre-line px-5 text-center text-xs font-semibold leading-tight text-white">
            {step.label}
          </span>
        </li>
      ))}
    </ol>
  );
}
