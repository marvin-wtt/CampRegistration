import { untranslated } from '@camp-registration/common/utils';
import TableComponentRegistry from '@/components/event/table/ComponentRegistry';
import { computed, type Ref, ref, watch } from 'vue';
import { ExpressionEvaluator } from '@/lib/surveyJs/ExpressionEvaluator';
import { valueAtPath } from '@camp-registration/common/form';
import { useRegistrationHelper } from '@/composables/registrationHelper';
import { TableCellRenderer } from '@/components/event/table/TableCellRenderer';
import { PURGED_CELL } from '@/components/event/table/tableCells/purgedCell';
import { usePurgedFields } from '@/composables/purgedData';

import type { QTable } from 'quasar';
import type {
  EventDetails,
  EventPhase,
  Registration,
  TableTemplate,
  TableColumnTemplate,
} from '@camp-registration/common/entities';
import type {
  CTableTemplate,
  CTableColumnTemplate,
} from '@/types/CTableTemplate';
import {
  buildLocalTableTemplates,
  type LocalTableTemplate,
} from '@/components/event/table/localTableTemplates';

export type Pagination = Exclude<QTable['pagination'], undefined>;

/** The generated template showing every form answer as stored. */
export const PLAIN_TEMPLATE_ID = '-1';

export interface ResultTableModelInput {
  questions: Ref<TableColumnTemplate[]>;
  registrations: Ref<Registration[]>;
  templates: Ref<TableTemplate[]>;
  event: Ref<EventDetails>;
  /** The event's phase; without one, every template counts as in phase. */
  phase?: Ref<EventPhase | undefined>;
}

export interface ResultTableModelOptions {
  initialTemplateId?: string | null;
}

function matchesSearch(value: unknown, search: string): boolean {
  if (value == null) {
    return false;
  }
  if (typeof value === 'string') {
    return value.toLowerCase().includes(search);
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value).toLowerCase().includes(search);
  }
  if (Array.isArray(value)) {
    return value.some((entry) => matchesSearch(entry, search));
  }
  if (typeof value === 'object') {
    return Object.values(value).some((entry) => matchesSearch(entry, search));
  }

  return false;
}

// Mirrors Quasar QTable's own default sort comparator (see
// node_modules/quasar/src/components/table/table-sort.js) so rows consumed
// outside the table itself (CSV export) land in the same order as what
// QTable renders on screen, instead of QTable's sort staying purely a
// display-time reshuffle that this composable's `rows` never reflected.
function compareSortValues(a: unknown, b: unknown): number {
  if (a == null) {
    return -1;
  }
  if (b == null) {
    return 1;
  }
  if (
    typeof a === 'number' &&
    typeof b === 'number' &&
    Number.isFinite(a) &&
    Number.isFinite(b)
  ) {
    return a - b;
  }
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() - b.getTime();
  }
  if (typeof a === 'boolean' && typeof b === 'boolean') {
    return Number(a) - Number(b);
  }

  // Matches QTable's own fallback exactly, including its blind spot: an
  // object-valued column (e.g. address) stringifies to a useless
  // "[object Object]" here, same as it would on screen.
  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  const strA = String(a).toLocaleString().toLowerCase();
  // eslint-disable-next-line @typescript-eslint/no-base-to-string
  const strB = String(b).toLocaleString().toLowerCase();

  return strA < strB ? -1 : strA === strB ? 0 : 1;
}

function fieldValue(column: CTableColumnTemplate, row: unknown): unknown {
  return typeof column.field === 'function'
    ? column.field(row)
    : valueAtPath(column.field, row);
}

// Exported (only) for direct unit testing — sortRows has no Vue/Pinia
// dependency of its own, unlike the rest of this composable.
export function sortRows(
  rows: Registration[],
  columns: CTableColumnTemplate[],
  pagination: Pagination,
): Registration[] {
  const column = pagination.sortBy
    ? columns.find((c) => c.name === pagination.sortBy)
    : undefined;

  if (!column || column.purged) {
    return rows;
  }

  const dir = pagination.descending ? -1 : 1;

  return [...rows].sort(
    (a, b) =>
      dir * compareSortValues(fieldValue(column, a), fieldValue(column, b)),
  );
}

export function useResultTableModel(
  input: ResultTableModelInput,
  options: ResultTableModelOptions = {},
) {
  const registrationAccessor = useRegistrationHelper();
  const { isPurged } = usePurgedFields(input.event);

  function markPurged(column: CTableColumnTemplate): CTableColumnTemplate {
    return isPurged(column.fieldName)
      ? { ...column, purged: true, sortable: false }
      : column;
  }

  const pagination = ref<Pagination>({
    rowsPerPage: 0,
    sortBy: null,
  });

  const groupFilter = ref<string[] | undefined>([]);

  const searchFilter = ref<string | null>('');

  // An event's groups are its countries.
  const groups = computed(() => input.event.value.countries);

  function isForOtherPhases(template: TableTemplate): boolean {
    const phase = input.phase?.value;
    const phases = template.phases ?? [];

    return phase !== undefined && phases.length > 0 && !phases.includes(phase);
  }

  function mapTemplate(
    template: TableTemplate | LocalTableTemplate,
  ): CTableTemplate {
    return {
      ...template,
      forOtherPhases: isForOtherPhases(template),
      columns: template.columns.map((column) =>
        markPurged({
          ...column,
          field: (row: unknown) => valueAtPath(column.field, row),
          fieldName: column.field,
        }),
      ),
    };
  }

  // Includes hidden, local templates so they stay resolvable by id (e.g. as a
  // dashboard route target) even though they are kept out of the picker below.
  const allTemplates = computed<CTableTemplate[]>(() => {
    const mapped: CTableTemplate[] = input.templates.value.map(mapTemplate);

    // Hidden, frontend-only templates used as deep-link targets.
    for (const local of buildLocalTableTemplates(
      registrationAccessor,
      input.event.value,
    )) {
      mapped.push(mapTemplate(local));
    }

    // Default template to show all information
    mapped.push({
      id: PLAIN_TEMPLATE_ID,
      title: untranslated('Original (Plain)'),
      columns: input.questions.value.map((column) =>
        markPurged({
          ...column,
          field: (row: unknown) => valueAtPath('data.' + column.field, row),
          fieldName: 'data.' + column.field,
        }),
      ),
      order: 99,
      generated: true,
    });

    return mapped.sort((a, b) => (a.order ?? 99) - (b.order ?? 99));
  });

  // Templates for another phase follow all others, the plain one included.
  const visibleTemplates = computed<CTableTemplate[]>(() => {
    const visible = allTemplates.value.filter((template) => !template.hidden);

    return [
      ...visible.filter((template) => !template.forOtherPhases),
      ...visible.filter((template) => template.forOtherPhases),
    ];
  });

  function applyTemplateSort(template: CTableTemplate) {
    pagination.value.sortBy = template.sortBy ?? null;
    pagination.value.descending = template.sortDirection === 'desc';
  }

  // The first template for the current phase. The plain one is only a last
  // resort, so when all are for other phases the first by order stands in.
  function defaultTemplate(): CTableTemplate {
    const visible = allTemplates.value.filter((template) => !template.hidden);
    const fallback = visible[0];
    if (!fallback) {
      throw new Error('No templates available');
    }

    return (
      visible.find(
        (template) =>
          !template.forOtherPhases && template.id !== PLAIN_TEMPLATE_ID,
      ) ?? fallback
    );
  }

  // Resolved against all templates so hidden, local targets (e.g. dashboard
  // deep links) can be selected.
  function findTemplate(id: string | null | undefined) {
    return id ? allTemplates.value.find((t) => t.id === id) : undefined;
  }

  // The selection is an id, fixed here from the inputs as they are at creation
  // — callers must create the model with its data loaded (see
  // `ResultTableInteractive`). Template list changes (realtime updates, edits)
  // never move it; they only replace the instance it resolves to. Should the
  // selected template be deleted, the default stands in.
  const selectedTemplateId = ref<string>(
    (findTemplate(options.initialTemplateId) ?? defaultTemplate()).id,
  );

  const template = computed<CTableTemplate>({
    get: () => findTemplate(selectedTemplateId.value) ?? defaultTemplate(),
    set: (value) => {
      selectedTemplateId.value = value.id;
    },
  });

  // The active template may be hidden (e.g. resolved from a dashboard deep
  // link); keep it in the select options so its label can still be rendered
  // instead of leaving the picker showing a blank selection.
  const templateOptions = computed<CTableTemplate[]>(() => {
    const visible = visibleTemplates.value;
    if (
      template.value.hidden &&
      !visible.some((t) => t.id === template.value.id)
    ) {
      return [...visible, template.value];
    }
    return visible;
  });

  // Keyed on the template's sort config rather than its instance, so an
  // unrelated update (a refetched copy, a renamed column) doesn't reset a sort
  // the user picked by clicking a column header, while switching templates or
  // editing the active one's sort does apply.
  watch(
    [
      () => template.value.id,
      () => template.value.sortBy,
      () => template.value.sortDirection,
    ],
    () => applyTemplateSort(template.value),
    { immediate: true },
  );

  const rows = computed<Registration[]>(() => {
    let r = [...input.registrations.value];

    // Preset filter
    if (template.value.filter != null) {
      const ex = new ExpressionEvaluator(template.value.filter);
      r = r.filter((row) => ex.evaluate(row));
    }

    // Waiting list
    if (
      template.value.filterStatus !== undefined &&
      template.value.filterStatus.length > 0
    ) {
      r = r.filter((row) => template.value.filterStatus?.includes(row.status));
    }

    // Local (frontend-only) predicate, e.g. "missing contact details"
    if (template.value.localFilter) {
      const predicate = template.value.localFilter;
      r = r.filter((row) => predicate(row));
    }

    // Role
    if (template.value.filterRoles) {
      r = r.filter((row) => {
        // If no role is set for a given registration, it is assumed that it is a participant registration
        const role = row.computedData.role ?? 'participant';

        return !template.value.filterRoles!.includes(role);
      });
    }

    // Group filter (interactive-only typically)
    if (Array.isArray(groupFilter.value) && groupFilter.value.length > 0) {
      r = r.filter((value) => {
        const group = registrationAccessor.group(value);
        return group && groupFilter.value?.includes(group);
      });
    }

    // Free-text search across the values of the visible template columns
    const search = searchFilter.value?.trim().toLowerCase() ?? '';
    if (search.length > 0) {
      const fields = template.value.columns
        .filter((column) => !column.purged)
        .map((column) => column.field);
      r = r.filter((row) =>
        fields.some((field) => {
          const value =
            typeof field === 'function' ? field(row) : valueAtPath(field, row);
          return matchesSearch(value, search);
        }),
      );
    }

    return sortRows(r, template.value.columns, pagination.value);
  });

  const columns = computed<CTableColumnTemplate[]>(() => {
    // A single-group event's column would always say the same.
    const cols = template.value.columns.filter(
      (column) =>
        groups.value.length > 1 ||
        column.source !== 'meta' ||
        column.fieldName !== 'group',
    );

    // Add index column as first column
    if (template.value.indexed) {
      cols.unshift({
        name: '_index',
        field: '',
        fieldName: '',
        label: {},
        align: 'center',
        renderAs: 'index',
        shrink: true,
      });
    }

    // Add actions column at the end
    if (template.value.actions !== false) {
      cols.push({
        name: '_action',
        align: 'center',
        label: {},
        field: '',
        fieldName: '',
        renderAs: 'action',
        shrink: true,
      });
    }

    return cols;
  });

  const renderers = computed(() => {
    const rendererMap = new Map<string, TableCellRenderer>();

    columns.value.forEach((column) => {
      // Custom (staff-entered) fields are meant to be editable text by
      // default, even if a column was ever persisted without an explicit
      // renderAs (e.g. via direct API use) — fall back to the editor rather
      // than the generic read-only default cell.
      column.renderAs ??= column.source === 'custom' ? 'editor' : 'default';

      // Shown in every row: no condition may hide that the data is gone.
      if (column.purged) {
        rendererMap.set(
          column.name,
          new TableCellRenderer(TableComponentRegistry.load(PURGED_CELL), {
            ...column,
            showIf: null,
            hideIf: null,
            isArray: false,
          }),
        );
        return;
      }

      const componentEntry = TableComponentRegistry.load(column.renderAs);

      if (componentEntry.component) {
        rendererMap.set(
          column.name,
          new TableCellRenderer(componentEntry, column),
        );
      }
    });

    return rendererMap;
  });

  return {
    pagination,
    templateOptions,
    template,
    rows,
    columns,
    renderers,
    groupFilter,
    searchFilter,
    groups,
  };
}
