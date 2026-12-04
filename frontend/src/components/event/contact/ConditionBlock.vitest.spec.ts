import { afterEach, describe, expect, it } from 'vitest';
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import Variable, {
  unwrapTemplateVariables,
  wrapTemplateVariables,
} from './VariableNode';
import Condition from './ConditionNode';
import ConditionBlock, {
  ConditionElse,
  liftConditionBlocks,
  lowerConditionBlocks,
} from './ConditionBlock';

let editor: Editor | undefined;

afterEach(() => {
  editor?.destroy();
});

function load(template: string) {
  editor = new Editor({
    // Node views need a mounted Vue app; the schema is what's under test.
    extensions: [
      StarterKit,
      Variable,
      Condition,
      ConditionBlock.extend({
        addNodeView: () => null,
        addExtensions: () => [
          ConditionElse.extend({ addNodeView: () => null }),
        ],
      }),
    ],
    content: liftConditionBlocks(wrapTemplateVariables(template)),
  });
  return editor;
}

const save = (e: Editor) =>
  unwrapTemplateVariables(lowerConditionBlocks(e.getHTML()));

const blockCount = (e: Editor) => {
  let count = 0;
  e.state.doc.descendants((node) => {
    if (node.type.name === 'conditionBlock') count++;
  });
  return count;
};

describe('condition blocks', () => {
  it('lifts a condition filling a paragraph and writes it back as it was', () => {
    const source =
      '<p>{{#if payment.outstanding}}<strong>{{ payment.outstandingWithCurrency }}</strong> is still open.{{else}}Paid in full.{{/if}}</p>';
    const e = load(source);

    expect(blockCount(e)).toBe(1);
    expect(save(e)).toBe(source);
  });

  it('lifts a condition around whole paragraphs', () => {
    const source =
      '{{#unless event.location}}<p>One</p><p>Two</p>{{else}}<p>Three</p>{{/unless}}';
    const e = load(source);

    expect(blockCount(e)).toBe(1);
    expect(save(e)).toBe(source);
  });

  it('keeps a comparison through the block', () => {
    const source =
      '{{#if (eq registration.values.role "counselor")}}<p>A</p><p>B</p>{{else}}<p>C</p>{{/if}}';
    const e = load(source);

    expect(blockCount(e)).toBe(1);
    expect(save(e)).toBe(source);
  });

  it('lifts nested conditions', () => {
    const source = '{{#if a}}<p>{{#if b}}x{{/if}}</p><p>y</p>{{/if}}';

    expect(blockCount(load(source))).toBe(2);
    expect(save(editor!)).toBe(source);
  });

  it('leaves a condition inside a sentence inline', () => {
    const source = '<p>Hi {{#if a}}there{{/if}}!</p>';
    const e = load(source);

    expect(blockCount(e)).toBe(0);
    expect(save(e)).toBe(source);
  });

  it('leaves unbalanced markers as they are', () => {
    const source = '<p>{{#if a}}</p><p>{{#if b}}x</p><p>{{/if}}</p>';
    const e = load(source);

    expect(blockCount(e)).toBe(0);
    expect(save(e)).toBe(source);
  });

  it('wraps the current paragraph in a new condition', () => {
    const e = load('<p>Hello</p><p>World</p>');
    e.commands.setTextSelection(2);
    e.commands.setConditionBlock({ value: 'event.name' });

    expect(save(e)).toBe('<p>{{#if event.name}}Hello{{/if}}</p><p>World</p>');
  });
});
