import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useEscape } from '../lib/useEscape';
import { useBackdropClose } from '../lib/useBackdropClose';
import { useDialogFocus } from '../lib/useDialogFocus';
import { useStore, type NewStep } from '../store';
import { STATUS_LABEL, isStepDone, projectStatus, todayISO, topSteps } from '../lib/status';
import type { Recurrence, Step } from '../types';
import { RECURRENCES, RECURRENCE_LABEL } from '../lib/recurrence';
import { LazyField } from './LazyField';
import { StepBoxes } from './ProjectCard';
import { IconArchive, IconCheck, IconGrip, IconPlus, IconTrash, IconX } from './Icons';
import { Sortable } from './Sortable';
import { useSortItem } from '../lib/useSortItem';

/** Create a new project (projectId undefined) or edit an existing one. */
export function ProjectEditor({
  projectId, defaultAreaId, onClose, onCreated, onStep,
}: { projectId?: string; defaultAreaId?: string; onClose: () => void; onCreated?: () => void; onStep: (s: Step) => void }) {
  // A half-filled new project is only in this form: ask before Escape or a backdrop click throws it away.
  const dirty = useRef(false);
  const closeGently = () => {
    if (dirty.current && !confirm('Elveted az új projektet? A beírt adatok elvesznek.')) return;
    onClose();
  };
  useEscape(closeGently);
  const backdrop = useBackdropClose(closeGently);
  const dialog = useDialogFocus<HTMLDivElement>();
  return (
    <div className="overlay center" {...backdrop}>
      <div ref={dialog} className="modal glass" role="dialog" aria-modal="true" aria-label={projectId ? 'Projekt szerkesztése' : 'Új projekt'}>
        {projectId ? <EditForm projectId={projectId} onClose={onClose} onStep={onStep} />
          : <CreateForm defaultAreaId={defaultAreaId} onClose={onClose} onCreated={onCreated} dirty={dirty} />}
      </div>
    </div>
  );
}

type DraftStep = NewStep & { key: string };
let draftSeq = 0;
const draft = (): DraftStep => ({ key: `draft-${++draftSeq}`, title: '', deadline: null });

/** One row of the new-project step list; the number doubles as the drag handle. */
function NewStepRow({ id, index, canDrag, children }: { id: string; index: number; canDrag: boolean; children: ReactNode }) {
  const item = useSortItem(id);
  return (
    <li ref={item.ref} style={item.style} className={`new-step ${item.dragging ? 'dragging' : ''}`}>
      {canDrag ? (
        <button type="button" ref={item.handleRef} className="step-index drag-index" {...item.handle}
          aria-label={`${index + 1}. lépés áthelyezése`} title="Húzd az áthelyezéshez">{index + 1}</button>
      ) : <span className="step-index">{index + 1}</span>}
      {children}
    </li>
  );
}

function CreateForm({ defaultAreaId, onClose, onCreated, dirty }: {
  defaultAreaId?: string; onClose: () => void; onCreated?: () => void; dirty: RefObject<boolean>;
}) {
  const { areas, createProject } = useStore();
  const [title, setTitle] = useState('');
  const [chosenArea, setAreaId] = useState(defaultAreaId ?? '');
  // The areas may still be loading when the form opens: then the first one is used once it arrives.
  const areaId = areas.some((a) => a.id === chosenArea) ? chosenArea : areas[0]?.id ?? '';
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [recurrence, setRecurrence] = useState<Recurrence | null>(null);
  const [steps, setSteps] = useState<DraftStep[]>(() => [draft()]);
  const [tried, setTried] = useState(false);
  const focusIdx = useRef(-1);

  const validSteps = steps.filter((s) => s.title.trim());
  dirty.current = !!(title.trim() || description.trim() || deadline || validSteps.length);
  const ok = title.trim() && areaId && validSteps.length > 0;

  const submit = () => {
    setTried(true);
    if (!ok) return;
    createProject(
      { area_id: areaId, title: title.trim(), description, deadline: deadline || null, recurrence },
      validSteps.map((s) => ({ title: s.title.trim(), deadline: s.deadline })),
    );
    onCreated?.(); // lets the page turn off the status filter, so it does not hide the new project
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
          {!areas.length && <small className="warn">Még nincs területed. Előbb hozz létre egyet a Beállításokban.</small>}
        </label>
        <label className="field">
          <span>Határidő</span>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
          {deadline && deadline < todayISO() && <small className="warn">Ez a nap már elmúlt: a projekt rögtön „Lejárt” lesz.</small>}
        </label>
        <RecurrenceField value={recurrence} onChange={setRecurrence} />
        <label className="field span-2">
          <span>Leírás</span>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Nem kötelező" />
        </label>
      </div>

      <h4 className="section-label">Lépések <small className="muted">— legalább egy kell</small></h4>
      <Sortable ids={steps.map((s) => s.key)} keyboard handles
        onReorder={(keys) => setSteps(keys.map((k) => steps.find((s) => s.key === k)!))}>
        <ol className="step-list">
          {steps.map((s, i) => (
            <NewStepRow key={s.key} id={s.key} index={i} canDrag={steps.length > 1}>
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
                    setSteps([...steps.slice(0, i + 1), draft(), ...steps.slice(i + 1)]);
                  }
                }} />
              <input type="date" value={s.deadline ?? ''} aria-label="Lépés határideje"
                onChange={(e) => setStep(i, { deadline: e.target.value || null })} />
              <button type="button" className="icon-btn sm danger" disabled={steps.length === 1} aria-label="Lépés törlése"
                onClick={(e) => e.detail < 2 && setSteps(steps.filter((_, k) => k !== i))}><IconTrash /></button>
            </NewStepRow>
          ))}
        </ol>
      </Sortable>
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSteps([...steps, draft()])}>
        <IconPlus size={16} /> Újabb lépés
      </button>
      {tried && validSteps.length === 0 && <p className="warn small">Adj meg legalább egy lépést.</p>}
      <p className="muted small">Tipp: Enterrel új lépést kezdhetsz, a sorszámot megfogva pedig átrendezheted a lépéseket. Allépéseket és leírást a létrehozás után, a lépésdobozra kattintva adhatsz hozzá.</p>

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
        <RecurrenceField value={project.recurrence ?? null} disabled={readOnly}
          created={!!project.next_id && data.projects.some((p) => p.id === project.next_id)}
          onChange={(recurrence) => store.updateProject(project.id, { recurrence })} />
        <label className="field span-2">
          <span>Leírás</span>
          <LazyField multiline rows={2} value={project.description} disabled={readOnly} placeholder="Nem kötelező"
            onSave={(description) => store.updateProject(project.id, { description })} />
        </label>
      </div>

      <h4 className="section-label">Lépések</h4>
      <Sortable ids={top.map((s) => s.id)} onReorder={store.reorderSteps} keyboard handles disabled={readOnly}>
        <ol className="step-list">
          {top.map((s, i) => (
            <EditStepRow key={s.id} step={s} index={i} readOnly={readOnly} onStep={onStep} onMsg={setMsg} />
          ))}
        </ol>
      </Sortable>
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
          if (confirm(`Törlöd a(z) „${project.title}” projektet az összes lépésével? Utána 10 másodpercig még visszavonhatod.`)) {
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

function EditStepRow({ step: s, index: i, readOnly, onStep, onMsg }: {
  step: Step; index: number; readOnly: boolean; onStep: (s: Step) => void; onMsg: (m: string | null) => void;
}) {
  const store = useStore();
  const item = useSortItem(s.id);
  const done = isStepDone(s, store.data.steps);
  const subCount = store.data.steps.filter((k) => k.parent_id === s.id).length;
  return (
    <li ref={item.ref} style={item.style} className={`edit-step ${done ? 'is-done' : ''} ${item.dragging ? 'dragging' : ''}`}>
      {!readOnly && (
        <button type="button" ref={item.handleRef} className="drag-handle" {...item.handle} aria-label={`${i + 1}. lépés áthelyezése`}>
          <IconGrip />
        </button>
      )}
      <button type="button" className={`check ${done ? 'on' : ''}`} disabled={readOnly} aria-label="Kész" aria-pressed={done}
        onClick={() => {
          // Unticking a finished step unticks all its sub-steps too: ask first (it has no undo).
          if (done && subCount && !confirm(`Leveszed a pipát a lépés mind a(z) ${subCount} allépéséről is?`)) return;
          store.updateStep(s.id, { done: !done });
        }}><IconCheck size={13} /></button>
      <LazyField value={s.title} required disabled={readOnly} aria-label={`${i + 1}. lépés neve`}
        onSave={(title) => store.updateStep(s.id, { title })} />
      <button type="button" className="chip-btn" onClick={() => onStep(s)}>
        Részletek{subCount ? ` · ${subCount} allépés` : ''}
      </button>
      {!readOnly && (
        <button type="button" className="icon-btn sm danger" aria-label="Törlés" onClick={(e) => {
          if (e.detail > 1) return; // 2nd click of a double click: the next step has slid under the pointer
          onMsg(store.deleteStep(s.id));
        }}><IconTrash /></button>
      )}
    </li>
  );
}

/** "Does not repeat / weekly / …" with a short explanation of what repeating does. */
function RecurrenceField({ value, onChange, disabled, created }: {
  value: Recurrence | null; onChange: (r: Recurrence | null) => void; disabled?: boolean; created?: boolean;
}) {
  return (
    <label className="field span-2">
      <span>Ismétlődés</span>
      <select value={value ?? ''} disabled={disabled} onChange={(e) => onChange((e.target.value || null) as Recurrence | null)}>
        <option value="">Nem ismétlődik</option>
        {RECURRENCES.map((r) => <option key={r} value={r}>{RECURRENCE_LABEL[r]}</option>)}
      </select>
      {value && (
        <small className="muted">
          {created
            ? 'A következő kör már létrejött. Az ismétlődés leállításához ott válaszd a „Nem ismétlődik” lehetőséget.'
            : 'Ha minden lépés kész, magától létrejön a következő kör ugyanezekkel a lépésekkel, eltolt határidőkkel.'}
        </small>
      )}
    </label>
  );
}
