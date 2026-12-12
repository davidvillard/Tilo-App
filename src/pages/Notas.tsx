// Notas: cosas para tener apuntadas que no son tareas (el wifi, las tallas, un teléfono, una receta…).
// Las ve y las edita todo el hogar. Las fijadas salen arriba; el resto, de la última cambiada a la más antigua.
import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { Pencil, Pin, PinOff, Plus, StickyNote, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Card, EmptyState, Field, PageHeader } from '@/components/bits';
import { dayShort, safeLink, uuid } from '@/lib/format';
import { useApp } from '@/lib/store';
import type { Note } from '@/lib/types';
import { cn } from '@/lib/utils';

const TITLE_MAX = 200;
const BODY_MAX = 10000;

const newest = (a: Note, b: Note) => b.updated_at.localeCompare(a.updated_at);
const hasText = (title: string, body: string) => Boolean(title.trim() || body.trim());

/** Ctrl+Intro (o Cmd+Intro) en el texto guarda la nota sin ir al botón. */
const submitOnCtrlEnter = (e: KeyboardEvent<HTMLTextAreaElement>) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    e.currentTarget.form?.requestSubmit();
  }
};

export function Notas() {
  const { data } = useApp();
  const [editing, setEditing] = useState<Note | null>(null);
  const pinned = data.notes.filter((n) => n.pinned).sort(newest);
  const others = data.notes.filter((n) => !n.pinned).sort(newest);

  return (
    <>
      <PageHeader title="Notas">
        {data.notes.length > 0 && <span className="text-sm text-muted-foreground">{data.notes.length} {data.notes.length === 1 ? 'nota' : 'notas'}</span>}
      </PageHeader>
      <div className="flex max-w-3xl flex-col gap-6">
        <NewNote />

        {data.notes.length === 0 ? (
          <EmptyState icon={StickyNote} title="Sin notas"
            text="Apunta lo que queráis tener a mano: el wifi, las tallas, un teléfono, una receta… No son tareas: no se marcan como hechas." />
        ) : (
          <>
            {pinned.length > 0 && <NoteGroup title={others.length ? 'Fijadas' : undefined} notes={pinned} onEdit={setEditing} />}
            {others.length > 0 && <NoteGroup title={pinned.length ? 'Otras' : undefined} notes={others} onEdit={setEditing} />}
          </>
        )}
      </div>
      <NoteSheet note={editing} onClose={() => setEditing(null)} />
    </>
  );
}

function NoteGroup({ title, notes, onEdit }: { title?: string; notes: Note[]; onEdit: (n: Note) => void }) {
  return (
    <section className="flex flex-col gap-3">
      {title && <h2 className="text-sm font-semibold text-muted-foreground">{title}</h2>}
      <ul className="grid gap-3 sm:grid-cols-2">
        {notes.map((n) => <NoteCard key={n.id} n={n} onEdit={() => onEdit(n)} />)}
      </ul>
    </section>
  );
}

function NoteCard({ n, onEdit }: { n: Note; onEdit: () => void }) {
  const { today, actions } = useApp();
  // Para los botones: el título o, si no tiene, el principio del texto («Fijar Receta de lentejas…»).
  const first = n.body.trim().split('\n')[0];
  const name = n.title.trim() || (first.length > 40 ? `${first.slice(0, 40)}…` : first) || 'nota';
  return (
    <li
      // Tocar la nota la abre para editarla; los enlaces y botones de dentro hacen lo suyo.
      onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button')) onEdit(); }}
      className={cn('flex cursor-pointer flex-col gap-2 rounded-xl border bg-card p-4 transition-colors hover:border-ink-3', n.pinned && 'border-planned/40 bg-planned-soft/40')}
    >
      {n.title.trim() && (
        <button type="button" onClick={onEdit} className="text-left font-semibold break-words underline-offset-4 hover:underline">{n.title}</button>
      )}
      {n.body.trim() && <p className="line-clamp-8 text-sm break-words whitespace-pre-wrap">{linkify(n.body)}</p>}
      <div className="mt-auto flex items-center gap-1 pt-1">
        <span className="mr-auto text-xs text-muted-foreground">{edited(n.updated_at, today)}</span>
        <Button variant="ghost" size="icon-sm" aria-label={`Editar ${name}`} onClick={onEdit}><Pencil /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={n.pinned ? `Desfijar ${name}` : `Fijar ${name} arriba`} aria-pressed={n.pinned}
          title={n.pinned ? 'Desfijar' : 'Fijar arriba'} onClick={() => actions.pinNote(n)}>
          {n.pinned ? <PinOff /> : <Pin />}
        </Button>
        <Button variant="delete-ghost" size="icon-sm" aria-label={`Eliminar ${name}`} onClick={() => actions.deleteNote(n)}><Trash2 /></Button>
      </div>
    </li>
  );
}

/** Apuntar una nota nueva: basta con el título o con el texto. */
function NewNote() {
  const { actions } = useApp();
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const valid = hasText(title, body);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    const ok = await actions.saveNote({ id: uuid(), title: title.trim(), body: body.trim(), pinned: false, updated_at: new Date().toISOString() }, 'Nota guardada');
    if (ok) { setTitle(''); setBody(''); }
  };

  return (
    <Card>
      <form onSubmit={add} className="flex flex-col gap-3">
        <Field label="Título (opcional)">
          <Input className="h-10" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Wifi, tallas, teléfono del fontanero…" maxLength={TITLE_MAX} />
        </Field>
        <Field label="Nota">
          <Textarea rows={3} value={body} onChange={(e) => setBody(e.target.value)} onKeyDown={submitOnCtrlEnter} placeholder="Escribe lo que quieras tener apuntado" maxLength={BODY_MAX} />
        </Field>
        <div className="flex justify-end">
          <Button type="submit" variant="save" size="lg" className="w-full sm:w-auto" disabled={!valid}><Plus /> Añadir nota</Button>
        </div>
      </form>
    </Card>
  );
}

function NoteSheet({ note, onClose }: { note: Note | null; onClose: () => void }) {
  const { actions } = useApp();
  const [shown, setShown] = useState<Note | null>(null);
  const [f, setF] = useState<Note | null>(null);
  if (note && note !== shown) { setShown(note); setF({ ...note }); }
  const n = f;
  const valid = Boolean(n && hasText(n.title, n.body));

  return (
    <Drawer open={Boolean(note)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DrawerContent className="mx-auto w-full max-w-lg">
        {n && (
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (!valid || !shown) return;
            const title = n.title.trim();
            const body = n.body.trim();
            const changed = title !== shown.title || body !== shown.body;
            if (!changed) { onClose(); return; }
            if (await actions.saveNote({ ...n, title, body, updated_at: new Date().toISOString() }, 'Nota guardada')) onClose();
          }}>
            <DrawerHeader>
              <DrawerTitle>Editar nota</DrawerTitle>
              <DrawerDescription>La ve y la puede cambiar todo el hogar.</DrawerDescription>
            </DrawerHeader>
            <div className="flex flex-col gap-3 overflow-y-auto px-4">
              <Field label="Título (opcional)">
                <Input className="h-10" value={n.title} onChange={(e) => setF({ ...n, title: e.target.value })} maxLength={TITLE_MAX} />
              </Field>
              <Field label="Nota">
                <Textarea autoFocus rows={8} value={n.body} onChange={(e) => setF({ ...n, body: e.target.value })} onKeyDown={submitOnCtrlEnter} maxLength={BODY_MAX} />
              </Field>
            </div>
            <DrawerFooter className="flex-row items-center">
              <Button type="button" variant="delete-ghost" className="mr-auto" onClick={() => { onClose(); actions.deleteNote(shown!); }}>
                <Trash2 /> Eliminar
              </Button>
              <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
              <Button type="submit" variant="save" disabled={!valid}>Guardar</Button>
            </DrawerFooter>
          </form>
        )}
      </DrawerContent>
    </Drawer>
  );
}

/** «hoy», «3 dic» o, si es de otro año, «3 dic 2025». Con la fecha local, no la UTC. */
function edited(iso: string, today: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (x: number) => String(x).padStart(2, '0');
  const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  if (local === today) return 'hoy';
  return local.slice(0, 4) === today.slice(0, 4) ? dayShort(local) : `${dayShort(local)} ${local.slice(0, 4)}`;
}

/** Las direcciones http(s) del texto se pueden abrir; el resto se queda como texto. */
function linkify(text: string): ReactNode[] {
  return text.split(/(https?:\/\/[^\s<>"]+)/g).map((part, i) => {
    if (i % 2 === 0) return part;
    const trail = part.match(/[.,;:!?)\]]+$/)?.[0] ?? ''; // «…mira https://x.es/a.» → el punto no es del enlace
    const url = safeLink(trail ? part.slice(0, -trail.length) : part);
    if (!url) return part;
    return (
      <span key={i}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="text-ring underline underline-offset-2 break-all">{url}</a>{trail}
      </span>
    );
  });
}
