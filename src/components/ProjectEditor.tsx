import { useRef, useState } from 'react';
import { useEscape } from '../lib/useEscape';
import { useStore, type NewStep } from '../store';
import { STATUS_LABEL, isStepDone, projectStatus, topSteps } from '../lib/status';
import type { Step } from '../types';
import { LazyField } from './LazyField';
import { StepBoxes } from './ProjectCard';
import { IconArchive, IconCheck, IconDown, IconPlus, IconTrash, IconUp, IconX } from './Icons';

/** Create a new project (projectId undefined) or edit an existing one. */
export function ProjectEditor({
  projectId, defaultAreaId, onClose, onStep,
}: { projectId?: string; defaultAreaId?: string; onClose: () => void; onStep: (s: Step) => void }) {
  useEscape(onClose);
  return (
    <div className="overlay center" onClick={onClose}>
      <div className="modal glass" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={projectId ? 'Projekt szerkesztése' : 'Új projekt'}>
        {projectId ? <EditForm projectId={projectId} onClose={onClose} onStep={onStep} />
          : <CreateForm defaultAreaId={defaultAreaId} onClose={onClose} />}
      </div>
    </div>
  );
}

function CreateForm({ defaultAreaId, onClose }: { defaultAreaId?: string; onClose: () => void }) {
  const { areas, createProject } = useStore();
  const [title, setTitle] = useState('');
  const [areaId, setAreaId] = useState(defaultAreaId ?? areas[0]?.id ?? '');
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [steps, setSteps] = useState<NewStep[]>([{ title: '', deadline: null }]);
  const [tried, setTried] = useState(false);
  const focusIdx = useRef(-1);

  const validSteps = steps.filter((s) => s.title.trim());
  const ok = title.trim() && areaId && validSteps.length > 0;

  const submit = () => {
    setTried(true);
    if (!ok) return;
    createProject(
      { area_id: areaId, title: title.trim(), description, deadline: deadline || null },
      validSteps.map((s) => ({ ...s, title: s.title.trim() })),
    );
    onClose();
  };

  const setStep = (i: number, patch: Partial<NewStep>) => setSteps(steps.map((s, k) => (k === i ? { ...s, ...patch } : s)));

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <header className="modal-head">
        <h2>Új projekt</h2>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Bezárás"><IconX /></button>
      </header>
      <div className="grid-2">
        <label className="field span-2">
          <span>Projekt neve</span>
          <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Pl. Éves jelentés" />
          {tried && !title.trim() && <small className="warn">Adj nevet a projektnek.</small>}
        </label>
        <label className="field">
          <span>Terület</span>
          <select value={areaId} onChange={(e) => setAreaId(e.target.value)}>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Határidő</span>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </label>
        <label className="field span-2">
          <span>Leírás</span>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Nem kötelező" />
        </label>
      </div>

      <h4 className="section-label">Lépések <small className="muted">— legalább egy kell</small></h4>
      <ol className="step-list">
        {steps.map((s, i) => (
          <li key={i} className="new-step">
            <span className="step-index">{i + 1}</span>
            <input value={s.title} placeholder={`${i + 1}. lépés`} aria-label={`${i + 1}. lépés neve`}
              ref={(el) => {
                if (el && focusIdx.current === i) {
                  focusIdx.current = -1;
                  el.focus();
                }
              }}
              onChange={(e) => setStep(i, { title: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  focusIdx.current = i + 1;
                  setSteps([...steps.slice(0, i + 1), { title: '', deadline: null }, ...steps.slice(i + 1)]);
                }
              }} />
            <input type="date" value={s.deadline ?? ''} aria-label="Lépés határideje"
              onChange={(e) => setStep(i, { deadline: e.target.value || null })} />
            <button type="button" className="icon-btn sm danger" disabled={steps.length === 1} aria-label="Lépés törlése"
              onClick={() => setSteps(steps.filter((_, k) => k !== i))}><IconTrash /></button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSteps([...steps, { title: '', deadline: null }])}>
        <IconPlus size={16} /> Újabb lépés
      </button>
      {tried && validSteps.length === 0 && <p className="warn small">Adj meg legalább egy lépést.</p>}
      <p className="muted small">Tipp: Enter-rel új lépést kezdhetsz. Allépéseket és leírást a létrehozás után, a lépésdobozra kattintva adhatsz hozzá.</p>

      <footer className="modal-foot">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Mégse</button>
        <button type="submit" className="btn btn-glow" disabled={tried && !ok}><IconCheck /> Projekt létrehozása</button>
      </footer>
    </form>
  );
}

function EditForm({ projectId, onClose, onStep }: { projectId: string; onClose: () => void; onStep: (s: Step) => void }) {
  const store = useStore();
  const { data, areas } = store;
  const project = data.projects.find((p) => p.id === projectId);
  const [newStep, setNewStep] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  if (!project) return null;

  const readOnly = project.status === 'archived';
  const st = projectStatus(project, data.steps);
  const top = topSteps(data.steps, project.id);

  return (
    <div>
      <header className="modal-head">
        <div className="grow">
          <LazyField className="title-input" value={project.title} required disabled={readOnly} aria-label="Projekt neve"
            onSave={(title) => store.updateProject(project.id, { title })} />
          <span className={`badge st-${st}`}>{readOnly ? 'Archivált' : STATUS_LABEL[st]}</span>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Bezárás"><IconX /></button>
      </header>

      <StepBoxes project={project} steps={data.steps} onStep={onStep} />

      <div className="grid-2">
        <label className="field">
          <span>Terület</span>
          <select value={project.area_id} disabled={readOnly} onChange={(e) => store.updateProject(project.id, { area_id: e.target.value })}>
            {areas.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span>Határidő</span>
          <input type="date" value={project.deadline ?? ''} disabled={readOnly}
            onChange={(e) => store.updateProject(project.id, { deadline: e.target.value || null })} />
        </label>
        <label className="field span-2">
          <span>Leírás</span>
          <LazyField multiline rows={2} value={project.description} disabled={readOnly} placeholder="Nem kötelező"
            onSave={(description) => store.updateProject(project.id, { description })} />
        </label>
      </div>

      <h4 className="section-label">Lépések</h4>
      <ol className="step-list">
        {top.map((s, i) => {
          const done = isStepDone(s, data.steps);
          const subCount = data.steps.filter((k) => k.parent_id === s.id).length;
          return (
            <li key={s.id} className={`edit-step ${done ? 'is-done' : ''}`}>
              <button type="button" className={`check ${done ? 'on' : ''}`} disabled={readOnly} aria-label="Kész"
                onClick={() => store.updateStep(s.id, { done: !done })}><IconCheck size={13} /></button>
              <LazyField value={s.title} required disabled={readOnly} aria-label={`${i + 1}. lépés neve`}
                onSave={(title) => store.updateStep(s.id, { title })} />
              <button type="button" className="chip-btn" onClick={() => onStep(s)}>
                Részletek{subCount ? ` · ${subCount} allépés` : ''}
              </button>
              {!readOnly && (
                <span className="row-actions">
                  <button type="button" className="icon-btn sm" disabled={i === 0} onClick={() => store.moveStep(s.id, -1)} aria-label="Fel"><IconUp /></button>
                  <button type="button" className="icon-btn sm" disabled={i === top.length - 1} onClick={() => store.moveStep(s.id, 1)} aria-label="Le"><IconDown /></button>
                  <button type="button" className="icon-btn sm danger" aria-label="Törlés" onClick={() => {
                    if (confirm(`Törlöd a(z) „${s.title}” lépést?`)) setMsg(store.deleteStep(s.id));
                  }}><IconTrash /></button>
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {!readOnly && (
        <form className="inline-add" onSubmit={(e) => {
          e.preventDefault();
          if (!newStep.trim()) return;
          store.addStep(project.id, null, newStep.trim());
          setNewStep('');
        }}>
          <input value={newStep} onChange={(e) => setNewStep(e.target.value)} placeholder="Új lépés…" />
          <button className="icon-btn" type="submit" aria-label="Lépés hozzáadása"><IconPlus /></button>
        </form>
      )}
      {msg && <p className="warn small">{msg}</p>}

      <footer className="modal-foot">
        <button type="button" className="btn btn-danger" onClick={() => {
          if (confirm(`Véglegesen törlöd a(z) „${project.title}” projektet az összes lépésével? Ez nem vonható vissza.`)) {
            store.deleteProject(project.id);
            onClose();
          }
        }}><IconTrash /> Törlés</button>
        <span className="grow" />
        {readOnly ? (
          <button type="button" className="btn btn-glow" onClick={() => { store.restoreProject(project.id); onClose(); }}>Visszaállítás</button>
        ) : st === 'done' ? (
          <button type="button" className="btn btn-glow" onClick={() => { store.archiveProject(project.id); onClose(); }}><IconArchive /> Archiválás</button>
        ) : (
          <button type="button" className="btn btn-ghost" onClick={onClose}>Kész</button>
        )}
      </footer>
    </div>
  );
}
