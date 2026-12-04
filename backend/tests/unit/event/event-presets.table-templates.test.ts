import { describe, expect, it } from 'vitest';
import { ConditionsParser } from 'survey-core';
import { TableTemplateReferenceChecker } from '@camp-registration/common/form';
import {
  EVENT_PRESET_NAMES,
  type TableTemplate,
} from '@camp-registration/common/entities';
import { EVENT_PRESETS } from '#app/event/presets/index';

function templatesOf(name: (typeof EVENT_PRESET_NAMES)[number]) {
  return EVENT_PRESETS[name].tableTemplates as unknown as TableTemplate[];
}

describe('event preset table templates', () => {
  it.each(EVENT_PRESET_NAMES)(
    '%s templates only reference what its form has',
    (name) => {
      const checker = new TableTemplateReferenceChecker(
        EVENT_PRESETS[name].form,
      );

      const issues = templatesOf(name).flatMap((template) =>
        checker
          .check(template)
          .map((issue) => ({ template: template.title, ...issue })),
      );

      expect(issues).toEqual([]);
    },
  );

  // An expression SurveyJS can't parse evaluates to false: the table or column stays empty.
  it.each(EVENT_PRESET_NAMES)('%s templates have valid expressions', (name) => {
    const expressions = templatesOf(name).flatMap((template) => [
      template.filter,
      ...template.columns.flatMap((column) => [column.showIf, column.hideIf]),
    ]);

    const invalid = expressions.filter(
      (expression) =>
        expression != null &&
        new ConditionsParser().parseExpression(expression) == null,
    );

    expect(invalid).toEqual([]);
  });
});
