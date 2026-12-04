import Handlebars from 'handlebars';
import { describeError } from '#utils/errors';

// The one place that knows which template engine renders manager-written
// subjects and bodies; everything else goes through this API.

// Comparisons for conditions, as `{{#if (eq role "counselor")}}`: the one
// thing templates may compute. A list matches when any of its items does.
const engine = Handlebars.create();

function same(value: unknown, operand: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((item) => same(item, operand));
  }
  // Only plain values compare; an object answer matches nothing.
  return (
    isPlain(value) && isPlain(operand) && String(value) === String(operand)
  );
}

function isPlain(value: unknown): value is string | number | boolean {
  return ['string', 'number', 'boolean'].includes(typeof value);
}

function compare(value: unknown, operand: unknown): number | null {
  const [a, b] = [Number(value), Number(operand)];
  return value == null || value === '' || Number.isNaN(a) || Number.isNaN(b)
    ? null
    : a - b;
}

const COMPARISONS = {
  eq: (value: unknown, operand: unknown) => same(value, operand),
  ne: (value: unknown, operand: unknown) => !same(value, operand),
  gt: (value: unknown, operand: unknown) => (compare(value, operand) ?? 0) > 0,
  lt: (value: unknown, operand: unknown) => (compare(value, operand) ?? 0) < 0,
};

for (const [name, helper] of Object.entries(COMPARISONS)) {
  engine.registerHelper(name, helper);
}

/** A template that can't be rendered: a fault of whoever wrote it. */
export class TemplateError extends Error {}

export function escapeHtml(value: string): string {
  return engine.escapeExpression(value);
}

/**
 * Renders a template against `context`. `html` escapes the values it inserts;
 * `text` doesn't, for subjects and other plain text. Only the built-in blocks
 * and the comparisons are allowed: no other helpers, no partials.
 *
 * @throws TemplateError when the template is malformed or uses an unknown helper.
 */
export function renderTemplate(
  source: string,
  context: object,
  format: 'html' | 'text',
): string {
  return compileTemplate(source, format)(context);
}

/**
 * `renderTemplate` split in two, for a template rendered many times: parses
 * once here, and the returned function renders. The SPA shell
 * (`#core/seo/shell`) is one, rendered for every page served.
 *
 * @throws TemplateError from either step, as `renderTemplate` does.
 */
export function compileTemplate(
  source: string,
  format: 'html' | 'text',
): (context: object) => string {
  let ast: hbs.AST.Program;
  try {
    ast = engine.parse(source);
  } catch (error) {
    // The parser throws plain `Error`s.
    throw new TemplateError(describeError(error));
  }

  const render = engine.compile(ast, {
    noEscape: format === 'text',
    knownHelpersOnly: true,
    knownHelpers: {
      if: true,
      unless: true,
      each: true,
      with: true,
      eq: true,
      ne: true,
      gt: true,
      lt: true,
    },
  });

  return (context) => {
    try {
      return render(context);
    } catch (error) {
      // Compiling is deferred to the first render, which is where unknown
      // helpers are found.
      if (error instanceof Handlebars.Exception) {
        throw new TemplateError(error.message);
      }
      throw error;
    }
  };
}
