// Movimientos: los gastos del mes por día, con buscador y filtros, y en otra pestaña los fijos.
import { useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, EmptyState, MonthSwitcher, NativeSelect, PageHeader } from '@/components/bits';
import { ExpenseRow } from '@/components/expenses';
import { FixedList } from '@/components/recurring';
import { expenseValue } from '@/lib/calc';
import { CATEGORIES, INCOME_CATEGORIES, categoryName } from '@/lib/categories';
import { dayLong, money, monthName } from '@/lib/format';
import { useApp } from '@/lib/store';
import { cn } from '@/lib/utils';

type Status = 'all' | 'real' | 'planned';

export function Movimientos() {
  const { data, ym, openSheet } = useApp();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<Status>('all');
  const [cat, setCat] = useState('');
  const [view, setView] = useState<'month' | 'fixed'>('month');

  // Gastos e ingresos sueltos del mes en la misma lista; los totales de arriba van por separado.
  const month = useMemo(() => [...data.expenses, ...data.incomes].filter((e) => e.date.startsWith(ym)), [data.expenses, data.incomes, ym]);
  const spent = month.filter((e) => e.kind !== 'income');
  const paid = spent.filter((e) => e.status === 'real').reduce((s, e) => s + expenseValue(e), 0);
  const pending = spent.filter((e) => e.status === 'planned').reduce((s, e) => s + expenseValue(e), 0);
  const earned = month.filter((e) => e.kind === 'income').reduce((s, e) => s + expenseValue(e), 0);

  const needle = q.trim().toLowerCase();
  const list = month
    .filter((e) => status === 'all' || e.status === status)
    .filter((e) => !cat || e.category === cat)
    .filter((e) => !needle || [e.note, categoryName(e.category), e.recipient ?? ''].some((s) => s.toLowerCase().includes(needle)))
    .sort((a, b) => b.date.localeCompare(a.date) || (a.status === 'planned' ? -1 : 1));
  const byDay = new Map<string, typeof list>();
  for (const e of list) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const filtered = Boolean(needle || cat || status !== 'all');

  return (
    <>
      <PageHeader title="Movimientos"><MonthSwitcher /></PageHeader>

      <div className="mb-4">
        <Segmented value={view} onChange={setView} options={[['month', 'Del mes'], ['fixed', 'Fijos']]} />
      </div>

      {view === 'fixed' ? <FixedList /> : <>

      <div className={cn('mb-4 grid grid-cols-2 gap-3', earned > 0 ? 'sm:max-w-xl sm:grid-cols-3' : 'sm:max-w-md')}>
        <Stat label="Pagado" value={money(paid)} />
        <Stat label="Previsto" value={money(pending)} tone="text-planned" />
        {earned > 0 && <Stat label="Ingresos sueltos" value={`+${money(earned)}`} tone="text-income" />}
      </div>

      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="h-10 pl-9" placeholder="Buscar gastos…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Buscar gastos" />
        </div>
        <div className="flex gap-2">
          <Segmented value={status} onChange={setStatus} options={[['all', 'Todos'], ['real', 'Pagados'], ['planned', 'Previstos']]} />
          <NativeSelect className="w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Categoría">
            <option value="">Categorías</option>
            <optgroup label="Gastos">{CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
            <optgroup label="Ingresos">{INCOME_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>
          </NativeSelect>
        </div>
      </div>

      {list.length ? (
        <Card className="py-1 md:py-1">
          {[...byDay.entries()].map(([day, items]) => (
            <div key={day}>
              <p className="first-cap pt-4 pb-1 text-xs font-semibold tracking-wide text-muted-foreground">{dayLong(day)}</p>
              {items.map((e) => <ExpenseRow key={e.id} e={e} />)}
            </div>
          ))}
        </Card>
      ) : filtered ? (
        <EmptyState icon={Search} title="Nada coincide con la búsqueda" text="Prueba con otra palabra o quita los filtros.">
          <Button variant="outline" onClick={() => { setQ(''); setCat(''); setStatus('all'); }}><X /> Quitar filtros</Button>
        </EmptyState>
      ) : (
        <EmptyState icon={Plus} title={`Sin gastos en ${monthName(ym)}`} text="Apunta el primero. Si aún no lo has pagado, márcalo como previsto y saldrá en «Próximos pagos».">
          <Button variant="save" onClick={() => openSheet({ mode: 'new' })}><Plus /> Nuevo gasto</Button>
        </EmptyState>
      )}

      </>}
    </>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="rounded-xl border px-4 py-3">
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className={cn('text-xl font-bold', tone)}>{value}</p>
    </div>
  );
}

function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex h-10 rounded-md border bg-muted p-0.5" role="radiogroup">
      {options.map(([v, label]) => (
        <button
          key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}
          className={cn('rounded px-3 text-sm font-medium transition-colors', value === v ? 'bg-background shadow-xs' : 'text-muted-foreground hover:text-foreground')}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
