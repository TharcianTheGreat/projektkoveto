import { useStore } from '../store';
import {
  STATUS_LABEL, childrenOf, deadlineText, isStepDone, projectProgress, projectStatus, stepStatus, topSteps,
} from '../lib/status';
import type { Project, Status, Step } from '../types';
import { Sortable } from './Sortable';
import { useSortItem } from '../lib/useSortItem';
import { IconArchive, IconCalendar } from './Icons';
import { RECURRENCE_LABEL } from '../lib/recurrence';

export function StepBoxes({ project, steps, onStep }: { project: Project; steps: Step[]; onStep?: (s: Step) => void }) {
  const { reorderSteps } = useStore();
  const top = topSteps(steps, project.id);
  const currentId = top.find((s) => !isStepDone(s, steps))?.id;
  // Only active projects shown with clickable boxes can be reordered by dragging.
  const draggable = !!onStep && project.status === 'active' && top.length > 1;
  return (
    <Sortable ids={top.map((s) => s.id)} onReorder={reorderSteps} layout="grid" disabled={!draggable}>
      <div className={`step-row ${draggable ? 'can-drag' : ''}`}>
        {top.map((s, i) => (
          <StepBox key={s.id} step={s} index={i} status={stepStatus(s, steps, s.id === currentId)}
            kids={childrenOf(steps, s.id)} onStep={onStep} />
        ))}
      </div>
    </Sortable>
  );
}

function StepBox({ step: s, index: i, status: st, kids, onStep }: {
  step: Step; index: number; status: Status; kids: Step[]; onStep?: (s: Step) => void;
}) {
  const item = useSortItem(s.id);
  return (
    <button
      ref={item.ref}
      style={item.style}
      {...item.listeners}
      type="button"
      className={`step-box st-${st} ${item.dragging ? 'dragging' : ''}`}
      title={`${i + 1}. ${s.title} — ${STATUS_LABEL[st]}`}
      aria-label={`${i + 1}. lépés: ${s.title}, ${STATUS_LABEL[st]}`}
      onClick={(e) => {
        e.stopPropagation();
        onStep?.(s);
      }}
      disabled={!onStep}
    >
      <span className="step-text">{s.label.trim() || s.title}</span>
      {kids.length > 0 && (
        <span className="step-dots">
          {kids.map((k) => <i key={k.id} className={k.done ? 'on' : ''} />)}
        </span>
      )}
    </button>
  );
}

export function ProjectCard({ project, onOpen, onStep }: { project: Project; onOpen: () => void; onStep: (s: Step) => void }) {
  const { data, archiveProject } = useStore();
  const st = projectStatus(project, data.steps);
  const prog = projectProgress(project.id, data.steps);
  const top = topSteps(data.steps, project.id);
  const current = top.find((s) => !isStepDone(s, data.steps));

  return (
    <article className={`card st-${st}`} onClick={onOpen} tabIndex={0} aria-label={`${project.title}: ${STATUS_LABEL[st]}`}
      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen()}>
      <div className="card-head">
        <h3>{project.title}</h3>
        {project.recurrence && (
          <span className="repeat-badge" title="Ismétlődő projekt: ha kész, magától létrejön a következő köre">
            ↻ {RECURRENCE_LABEL[project.recurrence].toLowerCase()}
          </span>
        )}
      </div>
      <StepBoxes project={project} steps={data.steps} onStep={onStep} />
      <p className="card-current">
        {current ? <>Most: <b>{current.title}</b></> : 'Minden lépés kész'}
      </p>
      <div className="card-foot">
        <span className="muted"><IconCalendar /> {deadlineText(project.deadline, st === 'done')}</span>
        <span className="muted">{prog.done}/{prog.total} lépés</span>
      </div>
      {st === 'done' && (
        <button type="button" className="btn btn-glow btn-sm card-archive"
          onClick={(e) => { e.stopPropagation(); archiveProject(project.id); }}>
          <IconArchive /> Archiválás
        </button>
      )}
    </article>
  );
}
