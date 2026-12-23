// Gastos e ingresos fijos: la lista con su estado en el mes visible, la hoja para cambiarlos y el
// selector de a qué meses afecta el cambio.
import { useState } from 'react';
import { Repeat, Trash2, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Drawer, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';
import { Card, CardTitle, CategoryIcon, EmptyState, Field, NativeSelect, Tag } from '@/components/bits';
import { useConfirm } from '@/components/confirm';
import { addMonths, expenseValue, toNumber, type RecurringPatch, type RecurringScope } from '@/lib/calc';
import { categoriesFor, categoryName } from '@/lib/categories';
import { cap, decimal, money, monthName } from '@/lib/format';
import { useApp } from '@/lib/store';
import type { Expense, Recurring } from '@/lib/types';
import { cn } from '@/lib/utils';

export function ScopePicker({ value, onChange, ym, monthDisabled }: {
  value: RecurringScope; onChange: (v: RecurringScope) => void; ym: string; monthDisabled?: boolean;
}) {
  const next = monthName(addMonths(ym, 1));
  const options: [RecurringScope, string, string][] = [
    ['month', `Solo ${monthName(ym)}`, 'Los demás meses no cambian.'],
    ['next', `De ${next} en adelante`, `${cap(monthName(ym))} se queda como está.`],
    ['all', 'Todos los meses', 'Lo que ya está pagado conserva su importe.'],
  ];
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="pb-1.5 text-sm font-medium text-muted-foreground">El cambio afecta a</legend>
      {options.map(([v, label, hint]) => {
        const disabled = v === 'month' && monthDisabled;
        return (
          <label key={v} className={cn('flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 transition-colors',
            value === v ? 'border-foreground/30 bg-accent' : 'hover:bg-accent/60', disabled && 'cursor-not-allowed opacity-50')}>
            <input type="radio" name="scope" className="size-4 accent-[var(--primary)]" checked={value === v} disabled={disabled} onChange={() => onChange(v)} />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{label}</span>
              <span className="block text-xs text-muted-foreground">{disabled ? `En ${monthName(ym)} no está apuntado.` : hint}</span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

/** La pestaña «Fijos» de Movimientos. */
export function FixedList() {
  const { data, ym, personName, openSheet } = useApp();
  const [open, setOpen] = useState<Recurring | null>(null);
  const rows = [...data.expenses, ...data.incomes];
  const inMonth = (t: Recurring) => rows.find((e) => e.recurring_id === t.id && e.date.startsWith(ym));
  const list = [...data.recurring].sort((a, b) => a.day - b.day);
  const groups: [string, Recurring[]][] = [
    ['Gastos fijos', list.filter((t) => t.kind !== 'income')],
    ['Ingresos fijos', list.filter((t) => t.kind === 'income')],
  ];

  if (!list.length) {
    return <EmptyState icon={Repeat} title="Todavía no hay fijos" text="Para añadir uno, marca «Se repite cada mes» al apuntar un gasto o un ingreso." />;
  }
  return (
    <div className="flex flex-col gap-5">
      {groups.filter(([, l]) => l.length).map(([title, l]) => (
        <Card key={title}>
          <CardTitle aside={<><b className="text-foreground">{money(l.reduce((s, t) => s + Number(t.amount), 0))}</b> al mes</>}>{title}</CardTitle>
          <ul className="divide-y">
            {l.map((t) => (
              <FixedRow key={t.id} t={t} e={inMonth(t)} who={personName(t.person_id)} onOpen={() => setOpen(t)}
                onPay={(e) => openSheet({ mode: 'pay', expense: e })} />
            ))}
          </ul>
        </Card>
      ))}
      <p className="max-w-[62ch] text-sm text-muted-foreground">
        Se apuntan solos como previstos al empezar cada mes. Toca uno para cambiarlo; para añadir otro, marca «Se repite cada mes» al apuntarlo.
      </p>
      <RecurringSheet t={open} row={open ? inMonth(open) : undefined} onClose={() => setOpen(null)} />
    </div>
  );
}

function FixedRow({ t, e, who, onOpen, onPay }: { t: Recurring; e?: Expense; who: string; onOpen: () => void; onPay: (e: Expense) => void }) {
  const { ym } = useApp();
  const income = t.kind === 'income';
  const name = t.note || categoryName(t.category);
  const value = e ? expenseValue(e) : Number(t.amount);
  return (
    <li className="flex items-center gap-3 py-3">
      <button type="button" onClick={onOpen} className="flex min-w-0 flex-1 items-center gap-3 text-left">
        <CategoryIcon id={t.category} />
        <span className="min-w-0 flex-1">
          <span className="block font-medium break-words">{name}</span>
          <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground">
            <span>Día {t.day} · {who}</span>
            {!e ? <Tag tone="neutral">sin apuntar en {monthName(ym)}</Tag>
              : e.status === 'planned' ? <Tag tone="plan">{income ? 'sin cobrar' : 'sin pagar'}</Tag>
                : <Tag tone="good">{income ? 'cobrado' : 'pagado'}</Tag>}
          </span>
        </span>
        <span className="text-right">
          <span className={cn('block font-semibold whitespace-nowrap', income && 'text-income')}>{income && '+'}{money(value)}</span>
          {Math.abs(value - Number(t.amount)) > 0.004 && <span className="block text-xs whitespace-nowrap text-muted-foreground">normal {money(Number(t.amount))}</span>}
        </span>
      </button>
      {e?.status === 'planned' && (
        <Button variant="outline" size="sm" aria-label={`${income ? 'Cobrar' : 'Pagar'} ${name}`} onClick={() => onPay(e)}>
          <Wallet /> <span className="hidden sm:inline">{income ? 'Cobrar' : 'Pagar'}</span>
        </Button>
      )}
    </li>
  );
}

function RecurringSheet({ t, row, onClose }: { t: Recurring | null; row?: Expense; onClose: () => void }) {
  const [shown, setShown] = useState<Recurring | null>(null);
  if (t && t !== shown) setShown(t);
  const r = t ?? shown;
  return (
    <Drawer open={Boolean(t)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DrawerContent className="mx-auto max-h-[92svh] w-full max-w-lg">
        {r && <RecurringForm key={r.id} r={r} row={row} onClose={onClose} />}
      </DrawerContent>
    </Drawer>
  );
}

function RecurringForm({ r, row, onClose }: { r: Recurring; row?: Expense; onClose: () => void }) {
  const { data, ym, actions } = useApp();
  const confirm = useConfirm();
  const [amount, setAmount] = useState(decimal(Number(r.amount)));
  const [note, setNote] = useState(r.note);
  const [cat, setCat] = useState(r.category);
  const [who, setWho] = useState(r.person_id ?? '');
  const [day, setDay] = useState(String(r.day));
  const [scope, setScope] = useState<RecurringScope>('next');

  const value = toNumber(amount);
  const d = Math.round(toNumber(day));
  const patch: RecurringPatch = {
    ...(value !== Number(r.amount) && { amount: value }),
    ...(note.trim() !== r.note && { note: note.trim() }),
    ...(cat !== r.category && { category: cat }),
    ...((who || null) !== r.person_id && { person_id: who || null }),
    ...(d !== Number(r.day) && { day: d }),
  };
  const valid = value > 0 && d >= 1 && d <= 31;
  const changed = Object.keys(patch).length > 0;

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={async (e) => { e.preventDefault(); if (valid && changed && await actions.updateRecurring(r, patch, ym, scope)) onClose(); }}
    >
      <DrawerHeader>
        <DrawerTitle>{cap(r.note || categoryName(r.category))}</DrawerTitle>
        <DrawerDescription>{r.kind === 'income' ? 'Ingreso fijo' : 'Gasto fijo'}, el día {r.day} de cada mes.</DrawerDescription>
      </DrawerHeader>
      <div className="flex min-h-0 flex-col gap-3 overflow-y-auto px-4 pb-2">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Importe"><Input className="h-10" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Día del mes"><Input className="h-10" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value)} /></Field>
        </div>
        <Field label="Concepto"><Input className="h-10" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Categoría">
            <NativeSelect value={cat} onChange={(e) => setCat(e.target.value)}>
              {categoriesFor(r.kind).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </NativeSelect>
          </Field>
          <Field label={r.kind === 'income' ? 'Quién lo recibe' : 'Quién paga'}>
            <NativeSelect value={who} onChange={(e) => setWho(e.target.value)}>
              <option value="">Común</option>
              {data.people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </NativeSelect>
          </Field>
        </div>
        <ScopePicker value={scope} onChange={setScope} ym={ym} monthDisabled={!row} />
      </div>
      <DrawerFooter className="flex-row items-center border-t pt-3">
        <Button
          type="button" variant="delete-ghost" className="mr-auto"
          onClick={async () => {
            const ok = await confirm({
              title: '¿Quitar este fijo?',
              text: `«${r.note || categoryName(r.category)}» dejará de apuntarse cada mes. Se borran sus previstos sin pagar; los que ya pagaste se quedan.`,
              ok: 'Quitar',
            });
            if (ok && await actions.removeRecurring(r)) onClose();
          }}
        >
          <Trash2 /> Quitar
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
        <Button type="submit" variant="save" disabled={!valid || !changed}>Guardar</Button>
      </DrawerFooter>
    </form>
  );
}
