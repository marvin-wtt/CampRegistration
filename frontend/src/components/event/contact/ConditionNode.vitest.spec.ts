import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Variable, {
  unwrapTemplateVariables,
  wrapTemplateVariables,
} from './VariableNode';
import Condition, {
  conditionSource,
  conditionWithoutElseAt,
  fromLiteral,
  toLiteral,
  parseCondition,
  scanConditions,
} from './ConditionNode';

let editor: Editor | undefined;

afterEach(() => {
  editor?.destroy();
});

function load(html: string) {
  editor = new Editor({
    extensions: [StarterKit, Variable, Condition],
    content: wrapTemplateVariables(html),
  });
  return editor;
}

describe('parseCondition', () => {
  it.each([
    '{{#if payment.outstanding}}',
    '{{#unless a.b}}',
    '{{else}}',
    '{{/if}}',
    '{{/unless}}',
    '{{#if (eq registration.values.role "counselor")}}',
    '{{#if (gt payment.outstanding 0)}}',
    '{{#if (lt event.minAge -2.5)}}',
  ])('round-trips %s', (source) => {
    const attrs = parseCondition(source);
    expect(attrs).not.toBeNull();
    expect(conditionSource(attrs!)).toBe(source);
  });
});

describe('toLiteral', () => {
  it('refuses text that would break out of the template', () => {
    expect(toLiteral('a"b')).toBeNull();
    expect(toLiteral('{{x}}')).toBeNull();
    expect(toLiteral('<b>')).toBeNull();
    expect(toLiteral(Number.NaN)).toBeNull();
  });

  it.each(['counselor', 12, -0.5])('round-trips %s', (value) => {
    expect(fromLiteral(toLiteral(value)!)).toBe(value);
  });
});

describe('Condition node', () => {
  it('keeps a conditional template through the editor', () => {
    const source =
      '<p>{{#if payment.outstanding}}<strong>{{ payment.outstandingWithCurrency }}</strong> is still open.{{else}}Paid in full.{{/if}}</p>';

    expect(unwrapTemplateVariables(load(source).getHTML())).toBe(source);
  });

  it('still reads a variable with a fallback as one variable', () => {
    const source =
      '<p>{{#if event.name}}{{ event.name }}{{else}}our camp{{/if}}</p>';
    const doc = load(source).state.doc;

    expect(scanConditions(doc).blocks).toHaveLength(0);
    expect(unwrapTemplateVariables(editor!.getHTML())).toBe(source);
  });

  it('flags markers that have no counterpart', () => {
    const { invalid, blocks } = scanConditions(
      load('<p>{{#if a}}x{{/unless}} y {{else}} {{#if b}}z</p>').state.doc,
    );

    expect(blocks).toHaveLength(2);
    expect(invalid).toHaveLength(3);
  });

  it('offers an else only inside a condition without one', () => {
    const doc = load(
      '<p>{{#if a}}then{{/if}} after {{#if b}}x{{else}}y{{/if}}</p>',
    ).state.doc;
    const inside = doc.textContent.indexOf('then') + 2;

    expect(conditionWithoutElseAt(doc, inside)).toBeDefined();
    expect(conditionWithoutElseAt(doc, doc.content.size - 2)).toBeUndefined();
  });

  it('wraps the selection in a condition', () => {
    const e = load('<p>Hello world</p>');
    e.commands.setTextSelection({ from: 7, to: 12 });
    e.commands.insertCondition({ value: 'payment.outstanding' });

    expect(unwrapTemplateVariables(e.getHTML())).toBe(
      '<p>Hello {{#if payment.outstanding}}world{{/if}}</p>',
    );
  });
});
