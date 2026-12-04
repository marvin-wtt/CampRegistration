import Handlebars from 'handlebars';
import { describeError } from '#utils/errors';

// The one place that knows which template engine renders manager-written
// subjects and bodies; everything else goes through this API.

/** A template that can't be rendered: a fault of whoever wrote it. */
export class TemplateError extends Error {}

export function escapeHtml(value: string): string {
  return Handlebars.escapeExpression(value);
}

/**
 * Renders a template against `context`. `html` escapes the values it inserts;
 * `text` doesn't, for subjects and other plain text. Only the built-in blocks
 * are allowed: no custom helpers, no partials.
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
    ast = Handlebars.parse(source);
  } catch (error) {
    // The parser throws plain `Error`s.
    throw new TemplateError(describeError(error));
  }

  const render = Handlebars.compile(ast, {
    noEscape: format === 'text',
    knownHelpersOnly: true,
    knownHelpers: {
      if: true,
      unless: true,
      each: true,
      with: true,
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
