import { describe, expect, it } from 'vitest';
import {
  extractFormFields,
  getSelectOptions,
  taggedField,
} from '../../../src/form/index.js';

describe('extractFormFields', () => {
  it('extracts field labels and values while applying prefixes and wildcards', () => {
    const form = {
      pages: [
        {
          name: 'profile',
          title: '[Profile](https://example.com/profile)',
          elements: [
            {
              type: 'text',
              name: 'participant_name',
              valueName: 'name',
              title: '[Participant name](https://example.com/name)',
            },
            {
              type: 'checkbox',
              name: 'activities',
              title: 'Activities',
              choices: ['Swimming', 'Hiking'],
            },
            {
              type: 'expression',
              name: 'computed_age',
              title: 'Computed age',
              expression: '18',
            },
            {
              type: 'html',
              name: 'introduction',
              html: '<p>Introduction</p>',
            },
          ],
        },
      ],
    };

    expect(extractFormFields(form, 'registration')).toEqual([
      {
        label: 'Profile > Participant name',
        value: 'registration.name',
      },
      {
        label: 'Profile > Activities > *',
        value: 'registration.activities.*',
      },
    ]);
  });

  it('extracts dynamic panel fields once regardless of the initial panel count', () => {
    const form = {
      pages: [
        {
          name: 'household',
          title: 'Household',
          elements: [
            {
              type: 'paneldynamic',
              name: 'attendees',
              title: 'Attendees',
              panelCount: 2,
              templateElements: [
                {
                  type: 'dropdown',
                  name: 'role',
                  title: 'Role',
                  choices: ['Leader', 'Member'],
                },
                {
                  type: 'checkbox',
                  name: 'interests',
                  title: 'Interests',
                  choices: ['Sports', 'Music'],
                },
              ],
            },
          ],
        },
      ],
    };

    expect(extractFormFields(form)).toEqual([
      {
        label: 'Household > Attendees > *',
        value: 'attendees.*',
      },
      {
        label: 'Household > Attendees > * > Role',
        value: 'attendees.*.role',
      },
      {
        label: 'Household > Attendees > * > Interests > *',
        value: 'attendees.*.interests.*',
      },
    ]);
  });
  it('lists fixed-row matrix answers per row', () => {
    const form = {
      elements: [
        {
          type: 'matrixdropdown',
          name: 'md',
          title: 'Sizes',
          rows: [{ value: 'r1', text: 'Shirt' }],
          columns: [{ name: 'c1', title: 'Size', cellType: 'text' }],
        },
        {
          type: 'matrix',
          name: 'm',
          title: 'Rate',
          rows: ['r1'],
          columns: ['a'],
        },
      ],
    };

    expect(extractFormFields(form)).toEqual([
      { label: 'Sizes', value: 'md' },
      { label: 'Sizes > Shirt > Size', value: 'md.r1.c1' },
      { label: 'Rate', value: 'm' },
      { label: 'Rate > r1', value: 'm.r1' },
    ]);
  });
});

describe('getSelectOptions', () => {
  it.each(['dropdown', 'checkbox', 'radiogroup', 'imagepicker', 'ranking'])(
    'extracts choices from %s questions',
    (type) => {
      const form = {
        elements: [
          {
            type,
            name: 'selection',
            choices: [{ value: 'first', text: 'First option' }],
          },
        ],
      };

      expect(getSelectOptions(form, 'selection')).toEqual({
        first: 'First option',
      });
    },
  );

  it('preserves localized labels and falls back to raw choice values', () => {
    const form = {
      elements: [
        {
          type: 'dropdown',
          name: 'status',
          choices: [
            'pending',
            {
              value: 'confirmed',
              text: {
                default: 'Confirmed',
                de: 'Bestaetigt',
              },
            },
          ],
        },
      ],
    };

    expect(getSelectOptions(form, 'status')).toEqual({
      pending: 'pending',
      confirmed: {
        default: 'Confirmed',
        de: 'Bestaetigt',
      },
    });
  });

  it('resolves select questions nested in dynamic panels', () => {
    const form = {
      elements: [
        {
          type: 'paneldynamic',
          name: 'attendees',
          templateElements: [
            {
              type: 'dropdown',
              name: 'role',
              choices: [
                { value: 'leader', text: 'Leader' },
                { value: 'member', text: 'Member' },
              ],
            },
          ],
        },
      ],
    };

    expect(getSelectOptions(form, 'attendees.*.role')).toEqual({
      leader: 'Leader',
      member: 'Member',
    });
  });

  it('unwraps custom select questions', () => {
    const form = {
      elements: [
        {
          type: 'country',
          name: 'country',
        },
      ],
    };

    expect(getSelectOptions(form, 'country')).toMatchObject({
      de: {
        de: 'Deutschland',
        en: 'Germany',
      },
    });
  });

  it('returns undefined for missing, non-select, and empty select fields', () => {
    const form = {
      elements: [
        {
          type: 'text',
          name: 'notes',
        },
        {
          type: 'dropdown',
          name: 'empty',
          choices: [],
        },
      ],
    };

    expect(getSelectOptions(form, 'missing')).toBeUndefined();
    expect(getSelectOptions(form, 'notes')).toBeUndefined();
    expect(getSelectOptions(form, 'empty')).toBeUndefined();
  });
  it('resolves fixed-row matrix cells', () => {
    const form = {
      elements: [
        {
          type: 'matrixdropdown',
          name: 'md',
          rows: ['r1'],
          columns: [{ name: 'c1', cellType: 'dropdown', choices: ['x'] }],
        },
      ],
    };

    expect(getSelectOptions(form, 'md.r1.c1')).toEqual({ x: 'x' });
  });

  it('labels the special items beside the choices', () => {
    const form = {
      elements: [
        {
          type: 'radiogroup',
          name: 'q',
          choices: ['a'],
          showOtherItem: true,
          showNoneItem: true,
        },
      ],
    };

    expect(Object.keys(getSelectOptions(form, 'q') ?? {})).toEqual([
      'a',
      'other',
      'none',
    ]);
  });

  it('resolves dynamic panel fields without their wildcard', () => {
    const form = {
      elements: [
        {
          type: 'paneldynamic',
          name: 'p',
          templateElements: [{ type: 'dropdown', name: 'd', choices: ['x'] }],
        },
      ],
    };

    expect(getSelectOptions(form, 'p.d')).toEqual({ x: 'x' });
  });
});

describe('taggedField', () => {
  it('finds the field of a tagged question, nested in a panel too', () => {
    const form = {
      elements: [
        { type: 'text', name: 'name' },
        {
          type: 'panel',
          name: 'p',
          elements: [{ type: 'dropdown', name: 'job', eventDataType: 'role' }],
        },
      ],
    };

    expect(taggedField(form, 'role')).toBe('job');
    expect(taggedField(form, 'address.city')).toBeUndefined();
  });
});
