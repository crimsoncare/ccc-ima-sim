import { useState, useMemo, useCallback } from 'react';
import { type Actor, StateCodes } from '@/core/actor';
import { clockTime } from '@/lib/format';

// Fills follow the process phases (see mining/activities.ts): meetings are
// solid in their phase colour, waits are outlined so they read as gaps.
const MEETING = { team: '#257de0', handoff: '#00b894', attending: '#6a4ce2' };
const NEUTRAL = { bg: '#cbd5e1', color: '#334155' };
const WAIT = { bg: '#fff4ec', color: '#b45309', border: 'inset 0 0 0 1.5px #f47230' };
const HIDDEN = { bg: 'transparent', color: 'transparent' };

const STATE_COLORS: Record<number, { bg: string; color: string; border?: string }> = {
  [StateCodes.PATIENT_BEFORE_ARRIVAL]: HIDDEN,
  [StateCodes.PATIENT_CHECKING_IN]: NEUTRAL,
  [StateCodes.PATIENT_WAITING_FOR_PREFERRED_CLINICAL_TEAM]: WAIT,
  [StateCodes.PATIENT_WAITING_FOR_ANY_CLINICAL_TEAM]: WAIT,
  [StateCodes.PATIENT_CLINICAL_TEAM_MEETING]: { bg: MEETING.team, color: '#fff' },
  [StateCodes.PATIENT_WAITING_FOR_ATTENDING]: WAIT,
  [StateCodes.PATIENT_ATTENDING_MEETING]: { bg: MEETING.attending, color: '#fff' },
  [StateCodes.PATIENT_CHECKING_OUT]: NEUTRAL,
  [StateCodes.PATIENT_FINISHED]: HIDDEN,
  [StateCodes.CLINICAL_TEAM_GROUP_HUDDLE]: NEUTRAL,
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_PATIENT]: WAIT,
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_PREFERRED_ATTENDING]: WAIT,
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_ANY_ATTENDING]: WAIT,
  [StateCodes.CLINICAL_TEAM_ATTENDING_MEETING]: { bg: MEETING.handoff, color: '#fff' },
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_PATIENT_ATTENDING_MEETING]: WAIT,
  [StateCodes.ATTENDING_WAITING_FOR_FIRST_CLINICAL_TEAM]: HIDDEN,
  [StateCodes.ATTENDING_WAITING_FOR_CLINICAL_TEAM]: WAIT,
  [StateCodes.ATTENDING_WAITING_FOR_PATIENT_ATTENDING_MEETING]: WAIT,
};

const STATE_NAMES: Record<number, string> = {
  [StateCodes.PATIENT_CHECKING_IN]: 'Checking in',
  [StateCodes.PATIENT_WAITING_FOR_PREFERRED_CLINICAL_TEAM]: 'Waiting for preferred clinical team',
  [StateCodes.PATIENT_WAITING_FOR_ANY_CLINICAL_TEAM]: 'Waiting for any clinical team',
  [StateCodes.PATIENT_CLINICAL_TEAM_MEETING]: 'Patient with clinical team',
  [StateCodes.PATIENT_WAITING_FOR_ATTENDING]: 'Waiting for attending',
  [StateCodes.PATIENT_ATTENDING_MEETING]: 'Patient with attending and team',
  [StateCodes.PATIENT_CHECKING_OUT]: 'Checking out',
  [StateCodes.CLINICAL_TEAM_GROUP_HUDDLE]: 'Group huddle',
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_PATIENT]: 'Waiting for a patient',
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_PREFERRED_ATTENDING]: 'Waiting for preferred attending',
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_ANY_ATTENDING]: 'Waiting for any attending',
  [StateCodes.CLINICAL_TEAM_ATTENDING_MEETING]: 'Team presenting to attending',
  [StateCodes.CLINICAL_TEAM_WAITING_FOR_PATIENT_ATTENDING_MEETING]: 'Waiting to see patient with attending',
  [StateCodes.ATTENDING_WAITING_FOR_CLINICAL_TEAM]: 'Waiting for a clinical team',
  [StateCodes.ATTENDING_WAITING_FOR_PATIENT_ATTENDING_MEETING]: 'Waiting to see patient',
};

const SCALE = 4.2; // px per minute
const TICK_MINUTES = 15;

interface TimelineProps {
  actors: Actor[];
}

export function Timeline({ actors }: TimelineProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  // Group actors by type, preserving simulation order
  const { attendings, clinicalTeams, patients } = useMemo(() => {
    const att: Actor[] = [];
    const ct: Actor[] = [];
    const pt: Actor[] = [];
    for (const a of actors) {
      if (a.type === 'Attending') att.push(a);
      else if (a.type === 'ClinicalTeam') ct.push(a);
      else if (a.type === 'Patient') pt.push(a);
    }
    return { attendings: att, clinicalTeams: ct, patients: pt };
  }, [actors]);

  // Build highlight set: which actor IDs should be visible when hovering
  const highlightSet = useMemo(() => {
    if (!hoveredId) return null;
    const set = new Set<string>();
    set.add(hoveredId);

    const actor = actors.find((a) => a.id === hoveredId);
    if (!actor) return set;

    if (actor.type === 'Patient') {
      if (actor.clinicalTeam) set.add(actor.clinicalTeam.id);
      if (actor.attending) set.add(actor.attending.id);
    } else if (actor.type === 'ClinicalTeam') {
      for (const p of actor.patientsSeen ?? []) {
        set.add(p.id);
        if (p.attending) set.add(p.attending.id);
      }
    } else if (actor.type === 'Attending') {
      for (const p of actor.patientsSeen ?? []) {
        set.add(p.id);
        if (p.clinicalTeam) set.add(p.clinicalTeam.id);
      }
    }
    return set;
  }, [hoveredId, actors]);

  const handleMouseEnter = useCallback((id: string) => setHoveredId(id), []);
  const handleMouseLeave = useCallback(() => setHoveredId(null), []);

  // Extend the axis to the quarter hour after the last event of this session.
  const lastEnd = actors.reduce((m, a) => Math.max(m, ...a.timeline.map((t) => t.end ?? t.start)), 180);
  const tickCount = Math.ceil(lastEnd / TICK_MINUTES) + 1;
  const timelineWidth = tickCount * TICK_MINUTES * SCALE;

  return (
    <div className="text-sm text-slate-600">
      {/* Time axis top */}
      <TimeRow
        actor={null}
        timelineWidth={timelineWidth}
          tickCount={tickCount}
        highlightSet={null}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        isLast={false}
      />
      {/* Attendings */}
      {attendings.map((a, i) => (
        <TimeRow
          key={a.id}
          actor={a}
          timelineWidth={timelineWidth}
          tickCount={tickCount}
          highlightSet={highlightSet}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          isLast={i === attendings.length - 1}
        />
      ))}
      {/* Clinical Teams */}
      {clinicalTeams.map((a, i) => (
        <TimeRow
          key={a.id}
          actor={a}
          timelineWidth={timelineWidth}
          tickCount={tickCount}
          highlightSet={highlightSet}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          isLast={i === clinicalTeams.length - 1}
        />
      ))}
      {/* Patients */}
      {patients.map((a, i) => (
        <TimeRow
          key={a.id}
          actor={a}
          timelineWidth={timelineWidth}
          tickCount={tickCount}
          highlightSet={highlightSet}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          isLast={i === patients.length - 1}
        />
      ))}
      {/* Time axis bottom */}
      <TimeRow
        actor={null}
        timelineWidth={timelineWidth}
          tickCount={tickCount}
        highlightSet={null}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        isLast={false}
      />
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-3 text-xs">
        <LegendItem color={MEETING.team} label="Patient with clinical team" />
        <LegendItem color={MEETING.handoff} label="Team presenting to attending" />
        <LegendItem color={MEETING.attending} label="Patient with attending" />
        <LegendItem color={NEUTRAL.bg} label="Check-in, check-out, huddle" />
        <LegendItem color="#f47230" label="Waiting" border />
      </div>
    </div>
  );
}

interface TimeRowProps {
  actor: Actor | null; // null = time axis row
  timelineWidth: number;
  tickCount: number;
  highlightSet: Set<string> | null;
  onMouseEnter: (id: string) => void;
  onMouseLeave: () => void;
  isLast: boolean;
}

function LegendItem({ color, label, border }: { color: string; label: string; border?: boolean }) {
  return (
    <span className="flex items-center gap-1.5 text-slate-600">
      <span
        className="w-3 h-3 rounded-sm inline-block shrink-0"
        style={border
          ? { background: 'transparent', boxShadow: `inset 0 0 0 2px ${color}` }
          : { background: color }
        }
      />
      {label}
    </span>
  );
}

function TimeRow({ actor, timelineWidth, tickCount, highlightSet, onMouseEnter, onMouseLeave, isLast }: TimeRowProps) {
  const isTimeAxis = actor === null;
  const dimmed = highlightSet !== null && actor !== null && !highlightSet.has(actor.id);

  return (
    <div
      className="flex items-center transition-opacity duration-200"
      style={{
        height: '1.6em',
        lineHeight: '1.6em',
        marginBottom: isLast ? '2em' : '1px',
        opacity: dimmed ? 0.25 : 1,
      }}
    >
      {/* Label */}
      <div
        className="shrink-0 overflow-hidden cursor-pointer select-none text-ellipsis whitespace-nowrap text-slate-700"
        style={{ width: '10em' }}
        onMouseEnter={actor ? () => onMouseEnter(actor.id) : undefined}
        onMouseLeave={actor ? onMouseLeave : undefined}
      >
        {actor?.id.replace('ClinicalTeam', 'Team').replace('-', ' ') ?? ''}
      </div>
      {/* Events track */}
      <div className="relative" style={{ width: timelineWidth, height: '1.6em' }}>
        {/* Tick marks */}
        {Array.from({ length: tickCount }, (_, i) => {
          const time = i * TICK_MINUTES;
          return (
            <div
              key={`tick-${i}`}
              className="absolute top-0"
              style={{
                left: time * SCALE,
                width: TICK_MINUTES * SCALE,
                height: '1.6em',
                borderLeft: '1px solid #e0e0e0',
                color: isTimeAxis ? '#9e9e9e' : 'transparent',
                textAlign: 'left',
                paddingLeft: '0.5em',
                fontSize: '85%',
                lineHeight: '1.6em',
              }}
            >
              {isTimeAxis ? clockTime(time).replace(/ [AP]M$/, '') : ''}
            </div>
          );
        })}
        {/* State bars */}
        {actor?.timeline.map((event, i) => {
          const end = event.end ?? 0;
          const duration = end - event.start;
          if (duration <= 0) return null;
          const style = STATE_COLORS[event.stateCode] ?? { bg: '#90a4ae', color: '#fff' };
          if (style.bg === 'transparent') return null;
          const label = Math.round(duration);
          return (
            <div
              key={i}
              className="absolute top-0 text-center"
              style={{
                left: event.start * SCALE,
                width: duration * SCALE,
                height: '1.6em',
                lineHeight: '1.6em',
                background: style.bg,
                color: style.color,
                boxShadow: style.border ?? 'none',
                borderLeft: '1px solid #f5f5f5',
                borderRadius: '1px',
                fontSize: duration * SCALE < 20 ? '0' : '11px',
                fontWeight: 600,
                overflow: 'hidden',
              }}
              title={`${STATE_NAMES[event.stateCode] ?? 'Other'}: ${duration.toFixed(1)} min (${clockTime(event.start)} – ${clockTime(end)})`}
            >
              {label}
            </div>
          );
        })}
      </div>
    </div>
  );
}
