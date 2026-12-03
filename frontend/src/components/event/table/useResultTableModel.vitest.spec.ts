import { describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import {
  PLAIN_TEMPLATE_ID,
  sortRows,
  useResultTableModel,
  type Pagination,
} from '@/components/event/table/useResultTableModel';
import { LOCAL_TEMPLATE_PENDING } from '@/components/event/table/localTableTemplates';
import type { CTableColumnTemplate } from '@/types/CTableTemplate';
import type {
  EventDetails,
  EventPhase,
  Registration,
  TableColumnTemplate,
  TableTemplate,
} from '@camp-registration/common/entities';

// The helper pulls in the event/registration stores; the template selection
// under test never calls into it.
vi.mock('@/composables/registrationHelper', () => ({
  useRegistrationHelper: () => ({}),
}));

function makePagination(overrides: Partial<Pagination> = {}): Pagination {
  return {
    sortBy: null,
    descending: false,
    rowsPerPage: 0,
    ...overrides,
  };
}

const nameColumn: CTableColumnTemplate = {
  name: 'name',
  label: { default: 'Name' },
  field: (row) => (row as Registration & { name: string }).name,
  fieldName: 'name',
};

const ageColumn: CTableColumnTemplate = {
  name: 'age',
  label: { default: 'Age' },
  field: (row) => (row as Registration & { age: number }).age,
  fieldName: 'age',
};

const rows = [
  { name: 'Charlie', age: 30 },
  { name: 'alice', age: 10 },
  { name: 'Bob', age: 20 },
] as unknown as Registration[];

describe('sortRows', () => {
  it('returns the rows unchanged when no column is sorted', () => {
    expect(sortRows(rows, [nameColumn], makePagination())).toEqual(rows);
  });

  it('returns the rows unchanged when sortBy references an unknown column', () => {
    expect(
      sortRows(rows, [nameColumn], makePagination({ sortBy: 'missing' })),
    ).toEqual(rows);
  });

  it('sorts ascending by a string column, case-insensitively', () => {
    const sorted = sortRows(
      rows,
      [nameColumn],
      makePagination({ sortBy: 'name' }),
    );

    expect(sorted.map((r) => (r as unknown as { name: string }).name)).toEqual([
      'alice',
      'Bob',
      'Charlie',
    ]);
  });

  it('sorts descending when pagination.descending is set', () => {
    const sorted = sortRows(
      rows,
      [nameColumn],
      makePagination({ sortBy: 'name', descending: true }),
    );

    expect(sorted.map((r) => (r as unknown as { name: string }).name)).toEqual([
      'Charlie',
      'Bob',
      'alice',
    ]);
  });

  it('sorts numerically for a numeric column instead of lexicographically', () => {
    const sorted = sortRows(
      rows,
      [ageColumn],
      makePagination({ sortBy: 'age' }),
    );

    expect(sorted.map((r) => (r as unknown as { age: number }).age)).toEqual([
      10, 20, 30,
    ]);
  });

  it('sorts null/undefined values first, ascending', () => {
    const withNull = [
      { name: 'Bob' },
      { name: null },
      { name: 'alice' },
    ] as unknown as Registration[];

    const sorted = sortRows(
      withNull,
      [nameColumn],
      makePagination({ sortBy: 'name' }),
    );

    expect(
      sorted.map((r) => (r as unknown as { name: string | null }).name),
    ).toEqual([null, 'alice', 'Bob']);
  });

  it('does not mutate the input array', () => {
    const copy = [...rows];
    sortRows(rows, [nameColumn], makePagination({ sortBy: 'name' }));

    expect(rows).toEqual(copy);
  });
});

describe('useResultTableModel template selection', () => {
  const storedTemplates = [
    { id: 'a', title: { default: 'A' }, columns: [], order: 1 },
    {
      id: 'b',
      title: { default: 'B' },
      columns: [],
      order: 2,
      sortBy: 'name',
    },
  ] as unknown as TableTemplate[];

  // The model is only ever created with its data loaded (the table mounts
  // behind `ResultTableInteractive`'s skeleton until then).
  function setup(initialTemplateId: string | null = null) {
    const input = {
      questions: ref<TableColumnTemplate[]>([]),
      registrations: ref<Registration[]>([]),
      templates: ref<TableTemplate[]>(storedTemplates),
      event: ref({ countries: [] } as unknown as EventDetails),
    };
    const model = useResultTableModel(input, { initialTemplateId });

    return { input, model };
  }

  function select(model: ReturnType<typeof setup>['model'], id: string) {
    model.template.value = model.templateOptions.value.find(
      (t) => t.id === id,
    )!;
  }

  it('selects the first template by default', () => {
    expect(setup().model.template.value.id).toBe('a');
  });

  it('selects a deep-linked template, including a hidden local one', () => {
    expect(setup('b').model.template.value.id).toBe('b');
    expect(setup(LOCAL_TEMPLATE_PENDING).model.template.value.id).toBe(
      LOCAL_TEMPLATE_PENDING,
    );
  });

  it('falls back to the default for an unknown deep link', () => {
    expect(setup('missing').model.template.value.id).toBe('a');
  });

  it('keeps the default selection when a template is added before it', async () => {
    const { input, model } = setup();

    input.templates.value = [
      { id: 'c', title: { default: 'C' }, columns: [], order: 0 },
      ...storedTemplates,
    ];
    await nextTick();

    expect(model.template.value.id).toBe('a');
  });

  it('keeps a picked template and resolves it to its updated instance', async () => {
    const { input, model } = setup();
    select(model, 'b');

    input.templates.value = storedTemplates.map((t) =>
      t.id === 'b' ? { ...t, title: { default: 'B (renamed)' } } : t,
    );
    await nextTick();

    expect(model.template.value.title).toEqual({ default: 'B (renamed)' });
  });

  it('falls back to the default when the selected template is deleted', async () => {
    const { input, model } = setup('b');

    input.templates.value = storedTemplates.filter((t) => t.id !== 'b');
    await nextTick();

    expect(model.template.value.id).toBe('a');
  });

  it("applies a template's sort when it is selected", async () => {
    const { model } = setup();
    expect(model.pagination.value.sortBy).toBeNull();

    select(model, 'b');
    await nextTick();

    expect(model.pagination.value.sortBy).toBe('name');
  });

  it('keeps a column-header sort across unrelated template updates', async () => {
    const { input, model } = setup();
    model.pagination.value.sortBy = 'age';

    input.templates.value = storedTemplates.map((t) => ({ ...t }));
    await nextTick();

    expect(model.pagination.value.sortBy).toBe('age');
  });

  it("re-applies the sort when the active template's sort is edited", async () => {
    const { input, model } = setup();
    model.pagination.value.sortBy = 'age';

    input.templates.value = storedTemplates.map((t) =>
      t.id === 'a' ? { ...t, sortBy: 'name', sortDirection: 'desc' } : t,
    );
    await nextTick();

    expect(model.pagination.value).toMatchObject({
      sortBy: 'name',
      descending: true,
    });
  });
});

describe('useResultTableModel group column', () => {
  const columns = [
    {
      name: 'last_name',
      field: 'computedData.lastName',
      label: { default: 'Name' },
    },
    {
      name: 'group',
      field: 'group',
      source: 'meta',
      label: { default: 'Group' },
    },
  ] as TableColumnTemplate[];

  function columnNames(countries: string[]) {
    const model = useResultTableModel({
      questions: ref<TableColumnTemplate[]>([]),
      registrations: ref<Registration[]>([]),
      templates: ref([
        { id: 'a', title: 'A', columns, order: 1, actions: false },
      ] as unknown as TableTemplate[]),
      event: ref({ countries } as unknown as EventDetails),
    });

    return model.columns.value.map((column) => column.name);
  }

  it('shows the group on an event with several', () => {
    expect(columnNames(['de', 'fr'])).toEqual(['last_name', 'group']);
  });

  it('hides it on a single-country event, where it never differs', () => {
    expect(columnNames(['de'])).toEqual(['last_name']);
  });
});

describe('useResultTableModel phases', () => {
  // Mirrors the camp preset: an overview meant for before the event.
  const templates = [
    {
      id: 'overview',
      title: 'Overview',
      columns: [],
      order: 0,
      phases: ['registration', 'preparation'],
    },
    { id: 'participants', title: 'Participants', columns: [], order: 1 },
    { id: 'team', title: 'Team', columns: [], order: 2 },
  ] as unknown as TableTemplate[];

  function setup(
    phase: EventPhase | undefined,
    stored: TableTemplate[] = templates,
  ) {
    return useResultTableModel({
      questions: ref<TableColumnTemplate[]>([]),
      registrations: ref<Registration[]>([]),
      templates: ref(stored),
      event: ref({ countries: [] } as unknown as EventDetails),
      phase: ref(phase),
    });
  }

  const ids = (model: ReturnType<typeof setup>) =>
    model.templateOptions.value.map((t) => t.id);

  it('opens a template in its own phase', () => {
    expect(setup('registration').template.value.id).toBe('overview');
  });

  it('opens the next template outside it, and moves it last', () => {
    const model = setup('running');

    expect(model.template.value.id).toBe('participants');
    expect(ids(model)).toEqual([
      'participants',
      'team',
      PLAIN_TEMPLATE_ID,
      'overview',
    ]);
    expect(model.templateOptions.value.at(-1)?.forOtherPhases).toBe(true);
  });

  it('treats every template as in phase without a known phase', () => {
    expect(setup(undefined).template.value.id).toBe('overview');
  });

  it('prefers the first by order over the plain template when none fits', () => {
    const model = setup('running', [templates[0]!]);

    expect(model.template.value.id).toBe('overview');
  });

  it('still opens a template for other phases from a deep link', () => {
    const model = useResultTableModel(
      {
        questions: ref<TableColumnTemplate[]>([]),
        registrations: ref<Registration[]>([]),
        templates: ref(templates),
        event: ref({ countries: [] } as unknown as EventDetails),
        phase: ref<EventPhase>('running'),
      },
      { initialTemplateId: 'overview' },
    );

    expect(model.template.value.id).toBe('overview');
  });
});

describe('useResultTableModel purged columns', () => {
  const columns = [
    {
      name: 'name',
      field: 'data.name',
      label: { default: 'Name' },
      sortable: true,
    },
    {
      name: 'allergies',
      field: 'data.allergies',
      label: { default: 'Allergies' },
      sortable: true,
      renderAs: 'text',
      hideIf: '{data.allergies} empty',
    },
  ] as TableColumnTemplate[];
  const form = {
    elements: [
      { type: 'text', name: 'name' },
      { type: 'comment', name: 'allergies', privacyCategory: 'allergies' },
    ],
  };
  const registrations = [
    // A stale value, as from a deletion still running.
    { data: { name: 'Bob', allergies: 'nuts' } },
    { data: { name: 'Ann' } },
  ] as unknown as Registration[];

  const DELETED = '2026-11-01T00:00:00.000Z';

  function build(
    sensitiveDataPurgedAt: string | null,
    sensitiveDataClearedAt = sensitiveDataPurgedAt,
  ) {
    const model = useResultTableModel({
      questions: ref<TableColumnTemplate[]>([]),
      registrations: ref(registrations),
      templates: ref([
        {
          id: 'a',
          title: 'A',
          columns,
          order: 1,
          actions: false,
          sortBy: 'allergies',
        },
      ] as unknown as TableTemplate[]),
      event: ref({
        countries: ['de'],
        form,
        sensitiveDataPurgedAt,
        sensitiveDataClearedAt,
        registrationDataPurgedAt: null,
      } as unknown as EventDetails),
    });
    return model;
  }

  it('leaves the columns alone while nothing was deleted', () => {
    const model = build(null);

    expect(model.columns.value.map((column) => column.purged)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('shows the answers an interrupted deletion left stored', () => {
    const model = build(DELETED, null);

    expect(model.columns.value.map((column) => column.purged)).toEqual([
      undefined,
      undefined,
    ]);
  });

  it('marks deleted answers, unsortable and always shown', () => {
    const model = build(DELETED);
    const [name, allergies] = model.columns.value;

    expect(name?.purged).toBeUndefined();
    expect(allergies).toMatchObject({ purged: true, sortable: false });
    expect(model.renderers.value.get('allergies')?.isVisible({})).toBe(true);
    // The template's sort on the deleted column is ignored.
    expect(model.rows.value).toEqual(registrations);
  });

  it('keeps deleted columns out of the search', () => {
    const model = build(DELETED);
    model.searchFilter.value = 'Ann';
    expect(model.rows.value).toHaveLength(1);

    model.searchFilter.value = 'nuts';
    expect(model.rows.value).toEqual([]);
  });
});
