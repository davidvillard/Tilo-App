import { describe, expect, test } from 'vitest';
import {
  christmasSeason, monthHasData, monthIncome, monthPlan, monthSummary, monthsWithData,
  monthNow, monthSpending, plannedVsPaid, prepareData, recurringDue, recurringRows, splitGiftIdeas, toNumber, weekStart,
} from './calc';
import type { Data, Expense, Job } from './types';

const job = (j: Partial<Job>): Job => ({
  id: 'a', person_id: 'p', name: 'x', type: 'fixed', monthly_net: null, payments: null, hourly_rate: null, usual_hours: 0, ...j,
});
const expense = (e: Partial<Expense>): Expense => ({
  id: Math.random().toString(36), date: '2026-11-01', category: 'otros', note: '', person_id: null,
  status: 'real', planned: null, amount: null, recurring_id: null, recipient: null, ...e,
});
const data = (d: Partial<Data>): Data => ({ people: [], jobs: [], shifts: [], expenses: [], plans: {}, recurring: [], wishes: [], members: [], giftIdeas: [], tasks: [], notes: [], incomes: [], ...d });

test('Navidad: visible del 1 de noviembre al 6 de enero, con los regalos de esa campaña', () => {
  expect(christmasSeason('2026-10-31').visible).toBe(false);
  expect(christmasSeason('2026-11-01')).toEqual({ year: 2026, visible: true, from: '2026-07-01', to: '2027-06-30' });
  expect(christmasSeason('2027-01-06')).toEqual({ year: 2026, visible: true, from: '2026-07-01', to: '2027-06-30' });
  expect(christmasSeason('2027-01-07').visible).toBe(false);
});

describe('meses con datos', () => {
  const d = data({
    jobs: [job({ monthly_net: 2000, payments: 12 })],
    expenses: [expense({ date: '2026-10-03', status: 'planned', planned: 50, category: 'ocio' })],
    plans: { '2026-08': { month: '2026-08-01', savings_goal: 500, budgets: {} } },
  });
  test('un mes cuenta solo si tiene gastos, previstos o plan propio', () => {
    expect(monthHasData(d, '2026-08')).toBe(true); // plan propio
    expect(monthHasData(d, '2026-09')).toBe(false); // solo hereda el plan de agosto y tiene sueldo
    expect(monthHasData(d, '2026-10')).toBe(true); // un previsto
  });
  test('el histórico se salta los meses vacíos', () => {
    expect(monthsWithData(d, '2026-11').map((m) => m.ym)).toEqual(['2026-08', '2026-10']);
  });
});

test('gastos fijos: meses pendientes y día ajustado a meses cortos', () => {
  const t = { day: 31, last_month: '2026-12-01' };
  expect(recurringDue([t], '2027-03').map((x) => x.date)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31']);
  expect(recurringDue([t], '2026-12')).toEqual([]);
  expect(recurringDue([{ ...t, day: 8 }], '2027-01').map((x) => x.date)).toEqual(['2027-01-08']);
});

test('toNumber acepta formato español', () => {
  expect(toNumber('1.234,56')).toBe(1234.56);
  expect(toNumber('12,5')).toBe(12.5);
  expect(toNumber('12.5')).toBe(12.5);
  expect(toNumber('abc')).toBe(0);
});

test('weekStart devuelve el lunes', () => {
  expect(weekStart('2026-11-08')).toBe('2026-11-02'); // domingo
  expect(weekStart('2026-11-02')).toBe('2026-11-02');
});

test('14 pagas: doble en junio y diciembre', () => {
  const d = data({ jobs: [job({ monthly_net: 2000, payments: 14 })] });
  expect(monthIncome(d, '2026-11').total).toBe(2000);
  expect(monthIncome(d, '2026-12').total).toBe(4000);
});

test('por horas: horas apuntadas y estimación de semanas vacías', () => {
  // Febrero 2027: del lunes 1 al domingo 28, 4 semanas exactas
  const d = data({
    jobs: [job({ id: 'j', type: 'hourly', hourly_rate: 10, usual_hours: 35 })],
    shifts: [{ job_id: 'j', week_start: '2027-02-01', hours: [8, 8, 0, 0, 8, 0, 0] }],
  });
  const r = monthIncome(d, '2027-02');
  expect(r.rows[0].hours).toBe(24);
  expect(r.estimated).toBeCloseTo(3 * 35 * 10);
  expect(r.total).toBeCloseTo(240 + 1050);
});

test('ahorro = ingresos - pagado - previsto, y plan heredado', () => {
  const d = data({
    jobs: [job({ monthly_net: 2000, payments: 12 })],
    expenses: [
      expense({ date: '2026-11-03', status: 'real', amount: 300, planned: 320, category: 'supermercado' }),
      expense({ date: '2026-11-20', status: 'planned', planned: 160, category: 'supermercado' }),
    ],
    plans: { '2026-09': { month: '2026-09-01', savings_goal: 500, budgets: { supermercado: 400 } } },
  });
  const s = monthSummary(d, '2026-11');
  expect(s.left).toBe(1540);
  expect(s.goal).toBe(500);
  expect(monthPlan(d, '2026-11').inheritedFrom).toBe('2026-09');
  expect(plannedVsPaid(d, '2026-11')[0].diff).toBe(-20);
});

test('Regalos: ni las ideas ni lo decidido cuentan; lo comprado sí, y lo apuntado desde «Nuevo gasto»', () => {
  const d = splitGiftIdeas(data({ expenses: [
    expense({ id: 'idea', recipient: 'Mamá', status: 'planned', planned: 50 }),
    expense({ id: 'decidido', recipient: 'Papá', status: 'planned', planned: 30, decided: true }),
    expense({ id: 'de-gasto', recipient: 'Lua', status: 'planned', planned: 15, decided: true, in_month: true }),
    expense({ id: 'comprado', recipient: 'Lua', status: 'real', amount: 20 }),
    expense({ id: 'normal', status: 'planned', planned: 10 }),
  ] }));
  expect(d.giftIdeas.map((e) => e.id)).toEqual(['idea', 'decidido']);
  expect(d.expenses.map((e) => e.id)).toEqual(['de-gasto', 'comprado', 'normal']);
  expect(monthSpending(d, '2026-11')).toMatchObject({ paid: 20, pending: 25 });
  // Volver a separar no cambia nada (los datos llegan ya separados al recargar).
  expect(splitGiftIdeas(d)).toEqual(d);
});

test('Ingresos sueltos: suman a lo que entra (cobrados y previstos) y no cuentan como gasto', () => {
  const d = prepareData(data({ expenses: [
    expense({ id: 'spotify', kind: 'income', category: 'reembolso', status: 'real', amount: 3.5 }),
    expense({ id: 'venta', kind: 'income', category: 'venta', status: 'planned', planned: 40 }),
    expense({ id: 'gasto', status: 'real', amount: 10 }),
  ] }));
  expect(d.incomes.map((e) => e.id)).toEqual(['spotify', 'venta']);
  expect(d.expenses.map((e) => e.id)).toEqual(['gasto']);
  const m = monthSummary(d, '2026-11');
  expect(m.income.extra).toMatchObject({ paid: 3.5, pending: 40 });
  expect(m.income.total).toBe(43.5);
  expect(m.spending.paid).toBe(10);
  expect(m.left).toBe(33.5);
  expect(prepareData(d)).toEqual(d);
});

test('Previsión del mes: resta el ahorro y, por categoría, lo mayor entre presupuesto y lo apuntado', () => {
  const d = prepareData(data({
    jobs: [job({ type: 'fixed', monthly_net: 2000, payments: 12 })],
    plans: { '2026-11': { month: '2026-11-01', savings_goal: 300, budgets: { transporte: 100, regalos: 400, supermercado: 200 } } },
    expenses: [
      expense({ category: 'supermercado', status: 'real', amount: 250 }),  // se pasa: cuenta 250
      expense({ category: 'transporte', status: 'real', amount: 40 }),     // dentro: cuenta 100
      expense({ category: 'ocio', status: 'planned', planned: 30 }),       // sin presupuesto: cuenta 30
      expense({ kind: 'income', category: 'reembolso', status: 'planned', planned: 60 }),
    ],
  }));
  const m = monthSummary(d, '2026-11');
  expect(m.income.total).toBe(2060);
  expect(m.committed).toBe(250 + 100 + 400 + 30);
  expect(m.reserved).toBe(60 + 400);
  expect(m.forecast).toBe(2060 - 300 - 780);
  expect(m.left).toBe(2060 - 290 - 30);
});

test('Ahora: solo cuentan los sueldos cuyo día de cobro ya pasó y los ingresos cobrados, menos lo pagado', () => {
  const d = prepareData(data({
    jobs: [
      job({ id: 'a', type: 'fixed', monthly_net: 2000, payments: 12, pay_day: 3 }),
      job({ id: 'b', type: 'fixed', monthly_net: 1000, payments: 12, pay_day: 10 }),
      job({ id: 'c', type: 'fixed', monthly_net: 500, payments: 12 }), // sin día: se da por cobrado
    ],
    expenses: [
      expense({ status: 'real', amount: 300 }),
      expense({ status: 'planned', planned: 100 }),
      expense({ kind: 'income', category: 'reembolso', status: 'real', amount: 10 }),
      expense({ kind: 'income', category: 'extra', status: 'planned', planned: 60 }),
    ],
  }));
  const early = monthNow(d, '2026-11', '2026-11-02');
  expect(early.received).toBe(510);
  expect(early.toCome.map((x) => x.job.id)).toEqual(['a', 'b']);
  expect(early.now).toBe(210);
  const mid = monthNow(d, '2026-11', '2026-11-05');
  expect(mid.received).toBe(2510);
  expect(mid.now).toBe(2210);
  expect(monthNow(d, '2026-11', '2026-12-01').received).toBe(3510); // mes pasado: todo cobrado
  // Lo que quedará no cambia con el día de cobro.
  expect(monthSummary(d, '2026-11').income.total).toBe(3570);
});

test('Ahora: la nómina que llega el mes anterior ya cuenta para el mes siguiente', () => {
  const d = prepareData(data({
    jobs: [
      job({ id: 'a', type: 'fixed', monthly_net: 1300, payments: 12, pay_day: 27, pay_ahead: true }),
      job({ id: 'b', type: 'fixed', monthly_net: 600, payments: 12, pay_day: 4 }),
      job({ id: 'c', type: 'fixed', monthly_net: 100, payments: 12 }),
    ],
  }));
  const dec = monthNow(d, '2026-12', '2026-11-30');
  expect(dec.received).toBe(1300);
  expect(dec.toCome.map((x) => [x.job.id, x.date])).toEqual([['b', '2026-12-04'], ['c', null]]);
  expect(monthNow(d, '2026-11', '2026-11-20').toCome.map((x) => x.job.id)).toEqual([]); // el 20 de noviembre ya llegaron las dos nóminas
});

test('Ahora: lo apartado para el ahorro se resta, y no se hereda al mes siguiente', () => {
  const d = prepareData(data({
    jobs: [job({ id: 'a', type: 'fixed', monthly_net: 1000, payments: 12 })],
    plans: { '2026-11': { month: '2026-11-01', savings_goal: 640, budgets: {}, saved: 520 } },
  }));
  expect(monthNow(d, '2026-11', '2026-11-20').now).toBe(480);
  expect(monthNow(d, '2026-12', '2026-12-02').saved).toBe(0);
});

test('Sueldo de un mes concreto: lo puesto a mano solo cuenta ese mes', () => {
  const d = data({ jobs: [job({ monthly_net: 700, payments: 12, month_amounts: { '2026-11': 900, '2026-12': 600 } })] });
  expect(monthIncome(d, '2026-11').total).toBe(900);
  expect(monthIncome(d, '2026-12').total).toBe(600);
  expect(monthIncome(d, '2027-01').total).toBe(700);
  expect(monthHasData(d, '2026-11')).toBe(true);
});

test('Ahorro: lo sacado vuelve a estar disponible', () => {
  const d = data({
    jobs: [job({ monthly_net: 1000, payments: 12 })],
    plans: { '2026-11': { month: '2026-11-01', savings_goal: 100, budgets: {}, saved: 100, withdrawn: 10 } },
  });
  expect(monthSummary(d, '2026-11').forecast).toBe(910);
  expect(monthNow(d, '2026-11', '2026-11-15').now).toBe(910);
  expect(monthSummary(d, '2026-12').withdrawn).toBe(0); // no se hereda
});

test('Cambiar un fijo: solo este mes, desde el siguiente o todos', () => {
  const rows = [
    expense({ id: 'oct', recurring_id: 'r', date: '2026-10-31', status: 'real', planned: 40, amount: 40 }),
    expense({ id: 'nov', recurring_id: 'r', date: '2026-11-30', status: 'planned', planned: 40 }),
    expense({ id: 'dic', recurring_id: 'r', date: '2026-12-31', status: 'planned', planned: 40 }),
    expense({ id: 'otro', recurring_id: null, date: '2026-11-03', status: 'planned', planned: 5 }),
  ];
  expect(recurringRows(rows, 'r', '2026-11', 'month', { amount: 50 }).map((e) => [e.id, e.planned])).toEqual([['nov', 50]]);
  expect(recurringRows(rows, 'r', '2026-11', 'next', { amount: 50 }).map((e) => [e.id, e.planned])).toEqual([['dic', 50]]);
  const all = recurringRows(rows, 'r', '2026-11', 'all', { amount: 50, day: 5 });
  expect(all.map((e) => [e.id, e.date, e.planned, e.amount])).toEqual([
    ['oct', '2026-10-31', 40, 40], // pagado: conserva importe y fecha
    ['nov', '2026-11-05', 50, null],
    ['dic', '2026-12-05', 50, null],
  ]);
});
