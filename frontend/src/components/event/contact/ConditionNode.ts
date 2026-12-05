import { InputRule, Node, PasteRule } from '@tiptap/core';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import type { VariableList } from './VariableNode';

export type ConditionHelper = 'if' | 'unless';

export const CONDITION_OPERATORS = ['eq', 'ne', 'gt', 'lt'] as const;
export type ConditionOperator = (typeof CONDITION_OPERATORS)[number];

export interface ConditionAttributes {
  kind: 'open' | 'else' | 'close';
  helper: ConditionHelper;
  // The tested path; only an `open` marker has one.
  value: string | null;
  // A comparison, as `{{#if (eq value operand)}}`, instead of a presence test.
  operator?: ConditionOperator | null;
  // The compared value as the template writes it: `"text"` or `12`.
  operand?: string | null;
}

export interface ConditionLabels {
  if: string;
  unless: string;
  else: string;
  end: string;
}

interface ConditionOptions {
  variables: VariableList;
  labels: ConditionLabels;
  // Resolves with the new tested path, or `undefined` to leave it as it is.
  edit: (attrs: ConditionAttributes) => Promise<string | undefined>;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    condition: {
      /** Wraps the selection, or an empty spot at the cursor, in a condition. */
      insertCondition: (options: { value: string }) => ReturnType;
      insertConditionElse: () => ReturnType;
    };
  }
}

const PATH = String.raw`[a-zA-Z0-9_.[\]]+`;
// Text that can't end the literal, the template block or read as markup.
const SAFE_TEXT = String.raw`[^"\{}<>&]*`;
const LITERAL = String.raw`"${SAFE_TEXT}"|-?\d+(?:\.\d+)?`;
const COMPARISON = String.raw`\(\s*(?<operator>${CONDITION_OPERATORS.join('|')})\s+(?<comparedPath>${PATH})\s+(?<operand>${LITERAL})\s*\)`;

/** A block helper marker as a template writes it. */
export const CONDITION_SOURCE = String.raw`\{\{\s*(?:#(?<openHelper>if|unless)\s+(?:(?<conditionPath>${PATH})|${COMPARISON})|(?<else>else)|\/(?<closeHelper>if|unless))\s*\}\}`;

const CONDITION_EXACT = new RegExp(`^${CONDITION_SOURCE}$`);
const SAFE_TEXT_EXACT = new RegExp(`^${SAFE_TEXT}$`);

/** The literal a template compares against, or null when `value` can't be one. */
export function toLiteral(value: string | number): string | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : null;
  }
  return SAFE_TEXT_EXACT.test(value) ? `"${value}"` : null;
}

export function fromLiteral(literal: string): string | number {
  return literal.startsWith('"') ? literal.slice(1, -1) : Number(literal);
}

export function parseCondition(source: string): ConditionAttributes | null {
  const groups = CONDITION_EXACT.exec(source.trim())?.groups;
  if (!groups) {
    return null;
  }
  if (groups.openHelper) {
    return {
      kind: 'open',
      helper: groups.openHelper as ConditionHelper,
      value: groups.conditionPath ?? groups.comparedPath ?? null,
      operator: (groups.operator as ConditionOperator | undefined) ?? null,
      operand: groups.operand ?? null,
    };
  }
  if (groups.closeHelper) {
    return {
      kind: 'close',
      helper: groups.closeHelper as ConditionHelper,
      value: null,
    };
  }

  return { kind: 'else', helper: 'if', value: null };
}

export function conditionSource({
  kind,
  helper,
  value,
  operator,
  operand,
}: ConditionAttributes) {
  switch (kind) {
    case 'open':
      return operator && operand != null
        ? `{{#${helper} (${operator} ${value} ${operand})}}`
        : `{{#${helper} ${value}}}`;
    case 'else':
      return '{{else}}';
    case 'close':
      return `{{/${helper}}}`;
  }
}

export const OPERATOR_SIGNS: Record<ConditionOperator, string> = {
  eq: '=',
  ne: '≠',
  gt: '>',
  lt: '<',
};

/** The variable a condition on `path` tests, by its comparison path or its own. */
export function conditionVariable(
  variables: VariableList,
  path: string | null,
) {
  return variables.find(
    ({ value, condition }) =>
      (condition?.path ?? value) === path || value === path,
  );
}

interface ConditionBlock {
  open: number;
  helper: ConditionHelper;
  else?: number;
  close?: number;
}

interface ConditionScan {
  blocks: ConditionBlock[];
  // Markers without a counterpart, which break the template.
  invalid: number[];
  // Inline content and the branch it is shown in.
  branches: { from: number; to: number; branch: 'then' | 'else' }[];
}

/** Pairs the markers of `doc` in order, the way Handlebars reads them. */
export function scanConditions(doc: ProseMirrorNode): ConditionScan {
  const blocks: ConditionBlock[] = [];
  const invalid: number[] = [];
  const branches: ConditionScan['branches'] = [];
  const stack: ConditionBlock[] = [];

  doc.descendants((node, pos) => {
    if (node.type.name === 'condition') {
      const attrs = node.attrs as ConditionAttributes;
      const top = stack.at(-1);
      if (attrs.kind === 'open') {
        const block = { open: pos, helper: attrs.helper };
        blocks.push(block);
        stack.push(block);
      } else if (!top || (attrs.kind === 'else' && top.else !== undefined)) {
        invalid.push(pos);
      } else if (attrs.kind === 'else') {
        top.else = pos;
      } else if (attrs.helper !== top.helper) {
        invalid.push(pos);
      } else {
        top.close = pos;
        stack.pop();
      }
      return false;
    }

    const top = stack.at(-1);
    if (top && node.isInline) {
      branches.push({
        from: pos,
        to: pos + node.nodeSize,
        branch: top.else === undefined ? 'then' : 'else',
      });
    }
    return !node.isInline;
  });

  invalid.push(...stack.map(({ open }) => open));

  return { blocks, invalid, branches };
}

/** The innermost condition around `pos` that has no else branch yet. */
export function conditionWithoutElseAt(doc: ProseMirrorNode, pos: number) {
  return scanConditions(doc)
    .blocks.filter(
      (block) =>
        block.close !== undefined &&
        block.else === undefined &&
        block.open < pos &&
        pos <= block.close,
    )
    .at(-1);
}

function decorate(doc: ProseMirrorNode): DecorationSet {
  const { branches, invalid } = scanConditions(doc);

  return DecorationSet.create(doc, [
    ...branches.map(({ from, to, branch }) =>
      Decoration.inline(from, to, { class: `condition-branch--${branch}` }),
    ),
    ...invalid.flatMap((pos) => {
      const node = doc.nodeAt(pos);
      return node
        ? [
            Decoration.node(pos, pos + node.nodeSize, {
              class: 'condition--invalid',
            }),
          ]
        : [];
    }),
  ]);
}

const INPUT_REGEX = new RegExp(`(${CONDITION_SOURCE})$`);
const PASTE_REGEX = new RegExp(CONDITION_SOURCE, 'g');

const Condition = Node.create<ConditionOptions>({
  name: 'condition',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: true,
  draggable: true,

  addOptions() {
    return {
      variables: [] as VariableList,
      labels: { if: 'If', unless: 'Unless', else: 'Otherwise', end: 'End' },
      edit: () => Promise.resolve(undefined),
    };
  },

  addAttributes() {
    const attribute = (name: keyof ConditionAttributes, fallback: unknown) => ({
      default: fallback,
      parseHTML: (element: HTMLElement) =>
        parseCondition(element.textContent)?.[name] ?? fallback,
      rendered: false,
    });

    return {
      kind: attribute('kind', 'open'),
      helper: attribute('helper', 'if'),
      value: attribute('value', null),
      operator: attribute('operator', null),
      operand: attribute('operand', null),
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-condition]' }];
  },

  renderHTML({ node }) {
    return [
      'span',
      { 'data-condition': '' },
      conditionSource(node.attrs as ConditionAttributes),
    ];
  },

  renderText({ node }) {
    return conditionSource(node.attrs as ConditionAttributes);
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      let current = node;
      const dom = document.createElement('span');

      const render = () => {
        const attrs = current.attrs as ConditionAttributes;
        const { labels, variables } = this.options;
        dom.className = `condition condition--${attrs.kind}`;
        dom.replaceChildren();

        const keyword = document.createElement('span');
        keyword.classList.add('condition-keyword');
        keyword.textContent =
          attrs.kind === 'open'
            ? labels[attrs.helper]
            : attrs.kind === 'else'
              ? labels.else
              : labels.end;
        dom.append(keyword);

        if (attrs.kind === 'open' && attrs.value) {
          const found = conditionVariable(variables, attrs.value);
          if (found?.category) {
            const category = document.createElement('span');
            category.classList.add('variable-category');
            category.textContent = found.category;
            dom.append(category);
          }
          const label = document.createElement('span');
          label.classList.add('condition-label');
          label.textContent = found?.label ?? attrs.value;
          dom.append(label);

          if (attrs.operator && attrs.operand != null) {
            const compared = fromLiteral(attrs.operand);
            const comparison = document.createElement('span');
            comparison.textContent = `${OPERATOR_SIGNS[attrs.operator]} ${
              found?.condition?.choices?.find(
                ({ value }) => value === String(compared),
              )?.label ?? compared
            }`;
            dom.append(comparison);
          }
        }
        dom.setAttribute('aria-label', dom.textContent);
      };
      render();

      dom.addEventListener('click', () => {
        const attrs = current.attrs as ConditionAttributes;
        if (!editor.isEditable || attrs.kind !== 'open') {
          return;
        }

        void this.options.edit(attrs).then((value) => {
          const pos = getPos();
          if (value === undefined || pos === undefined) {
            return;
          }
          editor
            .chain()
            .focus()
            .command(({ tr }) => {
              tr.setNodeMarkup(pos, undefined, { ...current.attrs, value });
              return true;
            })
            .run();
        });
      });

      return {
        dom,
        update: (updated) => {
          if (updated.type !== current.type) {
            return false;
          }
          current = updated;
          render();
          return true;
        },
      };
    };
  },

  addCommands() {
    return {
      insertCondition:
        ({ value }) =>
        ({ tr, dispatch }) => {
          const { from, to, empty } = tr.selection;
          if (dispatch) {
            tr.insert(
              to,
              this.type.create({ kind: 'close', helper: 'if', value: null }),
            );
            tr.insert(
              from,
              this.type.create({ kind: 'open', helper: 'if', value }),
            );
            tr.setSelection(
              TextSelection.create(tr.doc, empty ? from + 1 : to + 2),
            );
          }
          return true;
        },
      insertConditionElse:
        () =>
        ({ commands }) =>
          commands.insertContent({
            type: this.name,
            attrs: { kind: 'else', helper: 'if', value: null },
          }),
    };
  },

  addInputRules() {
    return [
      new InputRule({
        find: INPUT_REGEX,
        handler: ({ state, range, match }) => {
          const attrs = parseCondition(match[1] ?? '');
          if (attrs) {
            state.tr.replaceWith(range.from, range.to, this.type.create(attrs));
          }
        },
      }),
    ];
  },

  addPasteRules() {
    return [
      new PasteRule({
        find: PASTE_REGEX,
        handler: ({ state, range, match }) => {
          const attrs = parseCondition(match[0]);
          if (attrs) {
            state.tr.replaceWith(range.from, range.to, this.type.create(attrs));
          }
        },
      }),
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('conditionBranches'),
        state: {
          init: (_, { doc }) => decorate(doc),
          apply: (tr, decorations) =>
            tr.docChanged ? decorate(tr.doc) : decorations,
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});

export default Condition;
