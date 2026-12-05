import { Node } from '@tiptap/core';
import type { NodeViewRendererProps } from '@tiptap/core';
import type { ViewMutationRecord } from '@tiptap/pm/view';
import { VueRenderer, type Editor as VueEditor } from '@tiptap/vue-3';
import { markRaw } from 'vue';
import ConditionBlockHeader from './ConditionBlockHeader.vue';
import {
  conditionSource,
  parseCondition,
  type ConditionAttributes,
  type ConditionHelper,
  type ConditionOperator,
} from './ConditionNode';
import type { VariableList } from './VariableNode';

export interface ConditionBlockOptions {
  variables: VariableList;
  // Resolves with the path to test, or `undefined` when cancelled.
  pick: () => Promise<string | undefined>;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    conditionBlock: {
      /** Sends the selected paragraphs only when `value` has a value. */
      setConditionBlock: (options: { value: string }) => ReturnType;
    };
  }
}

const BLOCK = 'data-condition-block';
const ELSE = 'data-condition-else';
const MARKER = 'span[data-condition]';

type Child = ChildNode;

const isBlank = (node: Child) =>
  node.nodeType === 3 && !node.textContent?.trim();

function markerOf(node: Child | undefined): ConditionAttributes | null {
  return node instanceof Element && node.matches(MARKER)
    ? parseCondition(node.textContent ?? '')
    : null;
}

/** A marker standing on its own, bare or as the only content of a paragraph. */
function standaloneMarker(node: Child): ConditionAttributes | null {
  if (node instanceof Element && node.tagName === 'P') {
    const children = [...node.childNodes].filter((child) => !isBlank(child));
    return children.length === 1 ? markerOf(children[0]) : null;
  }
  return markerOf(node);
}

/** Whether the markers inside `node` pair up among themselves. */
function isBalanced(node: Child): boolean {
  const markers =
    node instanceof Element
      ? [...node.querySelectorAll(MARKER)].map((el) => markerOf(el))
      : [];
  const stack: ConditionHelper[] = [];
  for (const marker of markers) {
    if (marker?.kind === 'open') {
      stack.push(marker.helper);
    } else if (marker?.kind === 'close' && stack.pop() !== marker.helper) {
      return false;
    } else if (marker?.kind === 'else' && stack.length === 0) {
      return false;
    }
  }
  return stack.length === 0;
}

/** The else and close siblings that belong to the open marker at `start`. */
function findMatch(
  nodes: Child[],
  start: number,
  markerAt: (node: Child) => ConditionAttributes | null,
): { else: number | undefined; close: number } | null {
  const open = markerAt(nodes[start]!);
  let depth = 0;
  let elseAt: number | undefined;

  for (let i = start + 1; i < nodes.length; i++) {
    const node = nodes[i]!;
    const marker = markerAt(node);
    if (!marker) {
      if (!isBalanced(node)) {
        return null;
      }
    } else if (marker.kind === 'open') {
      depth++;
    } else if (marker.kind === 'else') {
      if (depth === 0) {
        if (elseAt !== undefined) {
          return null;
        }
        elseAt = i;
      }
    } else if (depth > 0) {
      depth--;
    } else {
      return marker.helper === open?.helper ? { else: elseAt, close: i } : null;
    }
  }
  return null;
}

function createBlock(
  { helper, value, operator, operand }: ConditionAttributes,
  then: Child[],
  otherwise: Child[] | null,
): HTMLElement {
  const block = document.createElement('div');
  block.setAttribute(BLOCK, '');
  block.dataset.helper = helper;
  block.dataset.value = value ?? '';
  if (operator && operand != null) {
    block.dataset.operator = operator;
    block.dataset.operand = operand;
  }
  block.append(...withParagraph(then));

  if (otherwise) {
    const elseBranch = document.createElement('div');
    elseBranch.setAttribute(ELSE, '');
    elseBranch.append(...withParagraph(otherwise));
    block.append(elseBranch);
  }

  liftSequence(block);
  return block;
}

function withParagraph(nodes: Child[]): Child[] {
  return nodes.some((node) => !isBlank(node))
    ? nodes
    : [document.createElement('p')];
}

function paragraphOf(nodes: Child[]): HTMLParagraphElement {
  const p = document.createElement('p');
  p.append(...nodes);
  return p;
}

/** `<p>{{#if x}}…{{else}}…{{/if}}</p>` as a block, if that is all it holds. */
function liftParagraph(p: Element) {
  const nodes = [...p.childNodes];
  const first = nodes.findIndex((node) => !isBlank(node));
  const last = nodes.findLastIndex((node) => !isBlank(node));
  if (first < 0 || markerOf(nodes[first])?.kind !== 'open') {
    return;
  }

  const match = findMatch(nodes, first, markerOf);
  if (!match || match.close !== last) {
    return;
  }

  const thenEnd = match.else ?? match.close;
  p.replaceWith(
    createBlock(
      markerOf(nodes[first])!,
      [paragraphOf(nodes.slice(first + 1, thenEnd))],
      match.else === undefined
        ? null
        : [paragraphOf(nodes.slice(match.else + 1, match.close))],
    ),
  );
}

function liftSequence(container: Element) {
  const nodes = [...container.childNodes].filter((node) => !isBlank(node));

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]!;
    const marker = standaloneMarker(node);
    const match =
      marker?.kind === 'open' ? findMatch(nodes, i, standaloneMarker) : null;

    if (marker && match) {
      const thenEnd = match.else ?? match.close;
      const block = createBlock(
        marker,
        nodes.slice(i + 1, thenEnd),
        match.else === undefined
          ? null
          : nodes.slice(match.else + 1, match.close),
      );
      // The branches moved into the block; only the markers are left.
      node.replaceWith(block);
      nodes[match.close]!.remove();
      if (match.else !== undefined) {
        nodes[match.else]!.remove();
      }
      i = match.close;
    } else if (node instanceof Element && node.tagName === 'P') {
      liftParagraph(node);
    } else if (node instanceof Element && !marker) {
      liftSequence(node);
    }
  }
}

function transform(html: string, apply: (root: Element) => void): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = document.createElement('div');
  root.append(template.content);
  apply(root);
  return root.innerHTML;
}

/**
 * Wraps each condition that spans whole paragraphs in a block, for the
 * editor. Expects the markers wrapped by `wrapTemplateVariables`; any other
 * condition stays inline.
 */
export function liftConditionBlocks(html: string): string {
  return html.includes('data-condition') ? transform(html, liftSequence) : html;
}

/** Turns the editor's condition blocks back into template markers. */
export function lowerConditionBlocks(html: string): string {
  if (!html.includes(BLOCK)) {
    return html;
  }

  return transform(html, (root) => {
    for (const block of root.querySelectorAll(`[${BLOCK}]`)) {
      const attrs = {
        helper: (block.getAttribute('data-helper') ?? 'if') as ConditionHelper,
        value: block.getAttribute('data-value'),
        operator: block.getAttribute(
          'data-operator',
        ) as ConditionOperator | null,
        operand: block.getAttribute('data-operand'),
      };
      const children = [...block.childNodes];
      const elseBranch = children.find(
        (node): node is Element =>
          node instanceof Element && node.hasAttribute(ELSE),
      );
      const then = children.filter((node) => node !== elseBranch);
      const otherwise = elseBranch ? [...elseBranch.childNodes] : null;
      const text = (kind: ConditionAttributes['kind']) =>
        document.createTextNode(conditionSource({ kind, ...attrs }));

      // One paragraph per branch keeps the compact form templates are written in.
      const single = (nodes: Child[]) =>
        nodes.length === 1 && nodes[0] instanceof Element
          ? nodes[0].tagName === 'P'
          : false;
      if (single(then) && (!otherwise || single(otherwise))) {
        const p = document.createElement('p');
        p.append(text('open'), ...then[0]!.childNodes);
        if (otherwise) {
          p.append(text('else'), ...otherwise[0]!.childNodes);
        }
        p.append(text('close'));
        block.replaceWith(p);
        continue;
      }

      block.replaceWith(
        text('open'),
        ...then,
        ...(otherwise ? [text('else'), ...otherwise] : []),
        text('close'),
      );
    }
  });
}

/**
 * A card: a Vue header bar above the editable branch content. Plain DOM, as
 * `VueNodeViewRenderer` drops a <script setup> render function in dev builds.
 */
function conditionView(
  { editor, node, getPos }: NodeViewRendererProps,
  options: ConditionBlockOptions,
) {
  const isElse = node.type.name === 'conditionElse';
  const dom = document.createElement('div');
  dom.className = isElse ? 'condition-else' : 'condition-block';
  const header = document.createElement('div');
  header.contentEditable = 'false';
  header.className = 'condition-block__header';
  if (!isElse) {
    header.dataset.dragHandle = '';
  }
  const contentDOM = document.createElement('div');
  contentDOM.className = 'condition-block__content';
  dom.append(header, contentDOM);

  // Views built before <editor-content> mounts have no app (no i18n, no
  // Quasar); it rebuilds every view once it has one.
  const renderer = (editor as VueEditor).appContext
    ? new VueRenderer(ConditionBlockHeader, {
        editor,
        // Raw: a proxied editor or node would leak proxies into the document.
        props: {
          editor: markRaw(editor),
          node: markRaw(node),
          getPos,
          options: markRaw(options),
        },
      })
    : null;
  if (renderer?.element) {
    header.append(renderer.element);
  }

  return {
    dom,
    contentDOM,
    update: (updated: typeof node) => {
      if (updated.type !== node.type) {
        return false;
      }
      renderer?.updateProps({ node: markRaw(updated) });
      return true;
    },
    selectNode: () => dom.classList.add('condition-block--selected'),
    deselectNode: () => dom.classList.remove('condition-block--selected'),
    stopEvent: (event: Event) => header.contains(event.target as Element),
    ignoreMutation: (mutation: ViewMutationRecord) =>
      !contentDOM.contains(mutation.target),
    destroy: () => renderer?.destroy(),
  };
}

export const ConditionElse = Node.create({
  name: 'conditionElse',
  content: 'block+',
  defining: true,
  isolating: true,

  parseHTML() {
    return [{ tag: `div[${ELSE}]` }];
  },

  renderHTML() {
    return ['div', { [ELSE]: '' }, 0];
  },

  addNodeView() {
    return (props) =>
      conditionView(props, {
        variables: [],
        pick: () => Promise.resolve(undefined),
      });
  },
});

const ConditionBlock = Node.create<ConditionBlockOptions>({
  name: 'conditionBlock',
  group: 'block',
  content: 'block+ conditionElse?',
  defining: true,
  isolating: true,
  draggable: true,

  addOptions() {
    return {
      variables: [] as VariableList,
      pick: () => Promise.resolve(undefined),
    };
  },

  addExtensions() {
    return [ConditionElse];
  },

  addAttributes() {
    return {
      helper: {
        default: 'if',
        parseHTML: (element) => element.getAttribute('data-helper') ?? 'if',
        rendered: false,
      },
      value: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-value'),
        rendered: false,
      },
      operator: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-operator'),
        rendered: false,
      },
      operand: {
        default: null,
        parseHTML: (element) => element.getAttribute('data-operand'),
        rendered: false,
      },
    };
  },

  parseHTML() {
    return [{ tag: `div[${BLOCK}]` }];
  },

  renderHTML({ node }) {
    const { helper, value, operator, operand } =
      node.attrs as ConditionAttributes;
    return [
      'div',
      {
        [BLOCK]: '',
        'data-helper': helper,
        'data-value': value,
        'data-operator': operator,
        'data-operand': operand,
      },
      0,
    ];
  },

  addNodeView() {
    return (props) => conditionView(props, this.options);
  },

  addCommands() {
    return {
      setConditionBlock:
        ({ value }) =>
        ({ commands }) =>
          commands.wrapIn(this.name, { helper: 'if', value }),
    };
  },
});

export default ConditionBlock;
