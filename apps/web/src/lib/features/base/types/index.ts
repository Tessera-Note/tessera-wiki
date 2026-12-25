export type PropertyType =
  | 'title'
  | 'text'
  | 'longText'
  | 'number'
  | 'select'
  | 'status'
  | 'multiSelect'
  | 'date'
  | 'person'
  | 'file'
  | 'page'
  | 'checkbox'
  | 'url'
  | 'email'
  | 'createdAt'
  | 'lastEditedAt'
  | 'createdBy'
  | 'lastEditedBy'
  | 'formula';

export type ViewType = 'table' | 'kanban' | 'calendar';

export const COMPUTED_TYPES: readonly PropertyType[] = [
  'createdAt',
  'lastEditedAt',
  'createdBy',
  'lastEditedBy',
  'formula'
];

export type Choice = {
  id: string;
  name: string;
  color?: string;
  category?: 'todo' | 'inProgress' | 'complete';
};

export type SelectTypeOptions = {
  choices?: Choice[];
  choiceOrder?: string[];
  disableColors?: boolean;
  defaultValue?: string | string[] | null;
};

export type SortConfig = { propertyId: string; direction: 'asc' | 'desc' };

export type FilterOperator =
  | 'eq'
  | 'neq'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'contains'
  | 'ncontains'
  | 'startsWith'
  | 'endsWith'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'before'
  | 'after'
  | 'onOrBefore'
  | 'onOrAfter'
  | 'any'
  | 'none'
  | 'all';

export type FilterCondition = { propertyId: string; op: FilterOperator; value?: unknown };
export type FilterGroup = { op: 'and' | 'or'; children: FilterNode[] };
export type FilterNode = FilterCondition | FilterGroup;

export function isGroup(node: FilterNode): node is FilterGroup {
  return 'children' in node;
}

export type ViewConfig = {
  sorts?: SortConfig[];
  filter?: FilterGroup;
  visiblePropertyIds?: string[];
  hiddenPropertyIds?: string[];
  propertyOrder?: string[];
  groupByPropertyId?: string;
  hiddenChoiceIds?: string[];
  choiceOrder?: string[];
  cardPropertyIds?: string[];
  datePropertyId?: string;
};

export const NO_VALUE_CHOICE_ID = '__no_value';
