import type { Choice, PropertyType, SelectTypeOptions } from './types';

export type Person = { id: string; name: string | null; avatarUrl: string | null };

export type PageRef = { id: string; slugId: string; title: string | null; icon: string | null };

export type CellContext = {
  people?: Record<string, Person>;
  pages?: Record<string, PageRef>;
  locale?: string;
};

export function choicesOf(options: unknown): Choice[] {
  const typed = (options ?? {}) as SelectTypeOptions;
  const choices = typed.choices ?? [];
  const order = typed.choiceOrder;
  if (!order?.length) return choices;

  const byId = new Map(choices.map((one) => [one.id, one]));
  const sorted = order.map((id) => byId.get(id)).filter((one): one is Choice => Boolean(one));
  for (const one of choices) if (!order.includes(one.id)) sorted.push(one);
  return sorted;
}

export function shownChoices(options: unknown): Choice[] {
  const found = choicesOf(options);
  const wanted = (options ?? {}) as { alphabetize?: boolean };
  if (!wanted.alphabetize) return found;
  return [...found].sort((left, right) =>
    left.name.localeCompare(right.name, undefined, { sensitivity: 'base' })
  );
}

export function asList(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((one) => String(one));
  if (value === null || value === undefined || value === '') return [];
  return [String(value)];
}

export function isEmptyCell(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

export function errorCode(value: unknown): string | null {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return null;
  const found = (value as { __err?: unknown }).__err;
  return typeof found === 'string' ? found : null;
}

const ERROR_KEYS: Record<string, string> = {
  MISSING_PROP: 'base.formula.error.MISSING_PROP',
  TYPE_MISMATCH: 'base.formula.error.TYPE_MISMATCH',
  DIV_BY_ZERO: 'base.formula.error.DIV_BY_ZERO',
  DATE_INVALID: 'base.formula.error.DATE_INVALID',
  DEPTH_EXCEEDED: 'base.formula.error.DEPTH_EXCEEDED',
  DEPENDENCY_ERROR: 'base.formula.error.DEPENDENCY_ERROR'
};

export function errorKey(value: unknown): string | null {
  const code = errorCode(value);
  return code ? (ERROR_KEYS[code] ?? null) : null;
}

export type NumberOptions = {
  format?: 'plain' | 'currency' | 'percent';
  precision?: number;
  separator?: 'comma-period' | 'period-comma' | 'space-comma' | 'space-period';
  currency?: string;
};

export type DateOptions = {
  includeTime?: boolean;
  timeFormat?: '12' | '24';
};

const SEPARATORS: Record<string, { thousands: string; fraction: string }> = {
  'comma-period': { thousands: ',', fraction: '.' },
  'period-comma': { thousands: '.', fraction: ',' },
  'space-comma': { thousands: ' ', fraction: ',' },
  'space-period': { thousands: ' ', fraction: '.' }
};

function settings(typeOptions: unknown): Record<string, unknown> {
  return typeOptions && typeof typeOptions === 'object' && !Array.isArray(typeOptions)
    ? (typeOptions as Record<string, unknown>)
    : {};
}

function grouped(whole: string, separator: string): string {
  const groups: string[] = [];
  let rest = whole;
  for (; /\d{4}$/.test(rest); rest = rest.slice(0, -3)) groups.unshift(rest.slice(-3));
  return [rest, ...groups].join(separator);
}

export function numberText(value: number, typeOptions: unknown): string {
  const { format, precision, separator, currency } = settings(typeOptions) as NumberOptions;
  const amount = format === 'percent' ? value * 100 : value;
  const [whole, fraction] = (
    typeof precision === 'number' ? amount.toFixed(precision) : String(amount)
  ).split('.');

  const marks = SEPARATORS[separator ?? ''] ?? SEPARATORS['comma-period'];
  const digits = [grouped(whole, marks.thousands), fraction].filter(Boolean).join(marks.fraction);
  if (format === 'percent') return `${digits}%`;
  return format === 'currency' ? `${digits} ${(currency || 'USD').toUpperCase()}` : digits;
}

export function dateText(value: string, typeOptions: unknown, language?: string): string {
  const moment = new Date(value);
  if (Number.isNaN(moment.getTime())) return value;

  const options = settings(typeOptions) as DateOptions;
  const date = moment.toLocaleDateString(language);
  if (!options.includeTime) return date;

  const time = moment.toLocaleTimeString(language, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: options.timeFormat === '12'
  });
  return `${date} ${time}`;
}

export function cellText(
  value: unknown,
  type: PropertyType,
  typeOptions: unknown,
  context: CellContext = {}
): string {
  if (isEmptyCell(value)) return '';

  if (type === 'checkbox') return value === true ? 'true' : 'false';

  if (type === 'select' || type === 'status' || type === 'multiSelect') {
    const names = new Map(choicesOf(typeOptions).map((one) => [one.id, one.name]));
    return asList(value)
      .map((id) => names.get(id) ?? id)
      .join(', ');
  }

  if (type === 'person' || type === 'createdBy' || type === 'lastEditedBy') {
    return asList(value)
      .map((id) => context.people?.[id]?.name ?? id)
      .join(', ');
  }

  if (type === 'page') {
    return asList(value)
      .map((id) => context.pages?.[id]?.title ?? id)
      .join(', ');
  }

  const failed = errorCode(value);
  if (failed) return `#${failed}`;

  if (type === 'file') {
    return asList(value)
      .map((one) =>
        one && typeof one === 'object'
          ? String((one as { name?: unknown }).name ?? '')
          : String(one)
      )
      .filter(Boolean)
      .join(', ');
  }

  if ((type === 'number' || type === 'formula') && typeof value === 'number') {
    return numberText(value, typeOptions);
  }

  if (type === 'date' && typeof value === 'string')
    return dateText(value, typeOptions, context.locale);

  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function sortKey(
  value: unknown,
  type: PropertyType,
  typeOptions: unknown,
  context: CellContext = {}
): number | string | null {
  if (isEmptyCell(value)) return null;

  if (type === 'number') {
    const made = Number(value);
    return Number.isFinite(made) ? made : null;
  }
  if (type === 'checkbox') return value === true ? 1 : 0;
  if (type === 'date' || type === 'createdAt' || type === 'lastEditedAt') {
    const made = new Date(String(value)).getTime();
    return Number.isNaN(made) ? null : made;
  }
  return cellText(value, type, typeOptions, context).toLowerCase();
}
