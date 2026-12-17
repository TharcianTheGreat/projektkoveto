import { useState } from 'react';
import { useEscape } from '../lib/useEscape';
import { useBackdropClose } from '../lib/useBackdropClose';
import { useDialogFocus } from '../lib/useDialogFocus';
import { useStore } from '../store';
import { STATUS_LABEL, childrenOf, deadlineText, isStepDone, stepStatus, topSteps } from '../lib/status';
import { LazyField } from './LazyField';
import { IconCheck, IconGrip, IconLeft, IconPlus, IconRight, IconTrash, IconX } from './Icons';
import { Sortable } from './Sortable';
import { useSortItem } from '../lib/useSortItem';
import type { Step } from '../types';

export function StepDrawer({ stepId, onClose }: { stepId: string; onClose: () => void }) {
  const store = useStore();
  const { data } = store;
  const step = data.steps.find((s) => s.id === stepId);
  const [newSub, setNewSub] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  useEscape(onClose);
  const backdrop = useBackdropClose(onClose);
  const dialog = useDialogFocus<HTMLElement>();
  if (!step) return null;

  const project = data.projects.find((p) => p.id === step.project_id);
  const readOnly = project?.status === 'archived';
  const top = topSteps(data.steps, step.project_id);
  const index = top.findIndex((s) => s.id === step.id);
  const currentId = top.find((s) => !isStepDone(s, data.steps))?.id;
  const st = stepStatus(step, data.steps, step.id === currentId);
  const kids = childrenOf(data.steps, step.id);
  const done = isStepDone(step, data.steps);

  const addSub = () => {
    if (!newSub.trim()) return;
    store.addStep(step.project_id, step.id, newSub.trim());
    setNewSub('');
  };

  return (
    <div className="overlay" {...backdrop}>
      <aside ref={dialog} className="drawer glass" role="dialog" aria-modal="true" aria-label="Lépés részletei">
        <header className="drawer-head">
          <div>
            <p className="eyebrow">{project?.title} · {index + 1}. lépés</p>
            <span className={`badge st-${st}`}>{STATUS_LABEL[st]}</span>
          </div>
          <button className="icon-btn" onClick={onClose} aria-label="Bezárás"><IconX /></button>
        </header>

        <label className="field">
          <span>Lépés neve</span>
          <LazyField value={step.title} required disabled={readOnly}
            onSave={(title) => store.updateStep(step.id, { title })} />
        </label>

        {!step.parent_id && (
          <label className="field">
            <span>Doboz felirata</span>
            <LazyField value={step.label} disabled={readOnly} placeholder={step.title}
              onSave={(label) => store.updateStep(step.id, { label })} />
            <small className="muted">Ez a rövid szöveg látszik a lépés dobozában. Ha üresen hagyod, a lépés neve jelenik meg.</small>
          </label>
        )}

        <button type="button" className={`done-toggle ${done ? 'on' : ''}`} disabled={readOnly} aria-pressed={done}
          onClick={() => {
            // Unticking a finished step unticks all its sub-steps too: ask first (it has no undo).
            if (done && kids.length && !confirm(`Leveszed a pipát a lépés mind a(z) ${kids.length} allépéséről is?`)) return;
            store.updateStep(step.id, { done: !done });
          }}>
          <span className="tick"><IconCheck /></span>
          {done ? 'Kész' : 'Késznek jelölöm'}
          {kids.length > 0 && <small className="muted"> (az összes allépéssel együtt)</small>}
        </button>

        <label className="field">
          <span>Határidő</span>
          <input type="date" value={step.deadline ?? ''} disabled={readOnly}
            onChange={(e) => store.updateStep(step.id, { deadline: e.target.value || null })} />
          {step.deadline && <small className="muted">{deadlineText(step.deadline, done)}</small>}
          {step.deadline && project?.deadline && step.deadline > project.deadline && (
            <small className="warn">Figyelem: később jár le, mint a projekt határideje.</small>
          )}
        </label>

        <label className="field">
          <span>Leírás</span>
          <LazyField multiline rows={4} value={step.description} disabled={readOnly} placeholder="Jegyzetek, teendők, linkek…"
            onSave={(description) => store.updateStep(step.id, { description })} />
        </label>

        {!step.parent_id && (
          <section className="subs">
            <h4>Allépések</h4>
            {kids.length === 0 && <p className="muted small">Ha felbontod allépésekre, a lépés akkor lesz kész, amikor mindegyik kész.</p>}
            <Sortable ids={kids.map((k) => k.id)} onReorder={store.reorderSteps} keyboard handles disabled={readOnly}>
              <ul>
                {kids.map((k, i) => <SubStepRow key={k.id} step={k} index={i} readOnly={readOnly} />)}
              </ul>
            </Sortable>
            {!readOnly && (
              <form className="inline-add" onSubmit={(e) => { e.preventDefault(); addSub(); }}>
                <input value={newSub} onChange={(e) => setNewSub(e.target.value)} placeholder="Új allépés…" />
                <button className="icon-btn" type="submit" aria-label="Hozzáadás"><IconPlus /></button>
              </form>
            )}
          </section>
        )}

        {!readOnly && !step.parent_id && (
          <footer className="drawer-foot">
            <div className="row">
              <button className="btn btn-ghost btn-sm" disabled={index === 0} onClick={() => store.moveStep(step.id, -1)}><IconLeft /> Előrébb</button>
              <button className="btn btn-ghost btn-sm" disabled={index === top.length - 1} onClick={() => store.moveStep(step.id, 1)}>Hátrébb <IconRight /></button>
            </div>
            <button className="btn btn-danger btn-sm" onClick={() => {
              const err = store.deleteStep(step.id);
              if (err) setMsg(err); else onClose();
            }}><IconTrash /> Lépés törlése</button>
            {msg && <p className="warn small">{msg}</p>}
          </footer>
        )}
      </aside>
    </div>
  );
}

function SubStepRow({ step: k, index: i, readOnly }: { step: Step; index: number; readOnly: boolean }) {
  const store = useStore();
  const item = useSortItem(k.id);
  return (
    <li ref={item.ref} style={item.style} className={`${k.done ? 'is-done' : ''} ${item.dragging ? 'dragging' : ''}`}>
      {!readOnly && (
        <button type="button" ref={item.handleRef} className="drag-handle" {...item.handle} aria-label={`${i + 1}. allépés áthelyezése`}>
          <IconGrip />
        </button>
      )}
      <button className={`check ${k.done ? 'on' : ''}`} disabled={readOnly} aria-label="Kész" aria-pressed={k.done}
        onClick={() => store.updateStep(k.id, { done: !k.done })}><IconCheck size={13} /></button>
      <LazyField value={k.title} required disabled={readOnly} aria-label="Allépés neve"
        onSave={(title) => store.updateStep(k.id, { title })} />
      {!readOnly && (
        <button className="icon-btn sm danger" aria-label="Törlés"
          onClick={(e) => e.detail < 2 && store.deleteStep(k.id)}><IconTrash /></button>
      )}
    </li>
  );
}
