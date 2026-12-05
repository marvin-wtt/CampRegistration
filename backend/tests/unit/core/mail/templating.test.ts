import { describe, expect, it } from 'vitest';
import { renderTemplate, TemplateError } from '#core/mail/templating';

describe('renderTemplate', () => {
  it('escapes inserted values in html', () => {
    expect(
      renderTemplate('<p>{{ name }}</p>', { name: "<b>O'Neil</b>" }, 'html'),
    ).toBe('<p>&lt;b&gt;O&#x27;Neil&lt;/b&gt;</p>');
  });

  it('inserts values as they are in text', () => {
    expect(
      renderTemplate('Hi {{ name }}', { name: "O'Neil & co" }, 'text'),
    ).toBe("Hi O'Neil & co");
  });

  it('allows the built-in blocks', () => {
    expect(
      renderTemplate('{{#if ok}}yes{{else}}no{{/if}}', { ok: false }, 'html'),
    ).toBe('no');
  });

  it.each([
    {
      source: '{{#if (eq role "lead")}}y{{/if}}',
      context: { role: 'lead' },
      out: 'y',
    },
    {
      source: '{{#if (eq role "lead")}}y{{/if}}',
      context: { role: 'kid' },
      out: '',
    },
    {
      source: '{{#if (ne role "lead")}}y{{/if}}',
      context: { role: null },
      out: 'y',
    },
    // A list matches when any item does.
    {
      source: '{{#if (eq tags "a")}}y{{/if}}',
      context: { tags: ['b', 'a'] },
      out: 'y',
    },
    {
      source: '{{#if (eq ok "true")}}y{{/if}}',
      context: { ok: true },
      out: 'y',
    },
    { source: '{{#if (eq n 5)}}y{{/if}}', context: { n: 5 }, out: 'y' },
    { source: '{{#if (gt n 0)}}y{{/if}}', context: { n: 12.5 }, out: 'y' },
    { source: '{{#if (lt n 18)}}y{{/if}}', context: { n: 18 }, out: '' },
    // Nothing to compare is neither bigger nor smaller.
    { source: '{{#if (gt n 0)}}y{{/if}}', context: { n: null }, out: '' },
    { source: '{{#if (lt n 1)}}y{{/if}}', context: { n: '' }, out: '' },
  ])(
    'compares in conditions: $source with $context',
    ({ source, context, out }) => {
      expect(renderTemplate(source, context, 'html')).toBe(out);
    },
  );

  it.each([
    { name: 'an unclosed block', source: '{{#if ok}}yes' },
    { name: 'an unknown helper', source: '{{shout name}}' },
    { name: 'a partial', source: '{{> header}}' },
  ])('throws a TemplateError for $name', ({ source }) => {
    expect(() =>
      renderTemplate(source, { ok: true, name: 'x' }, 'html'),
    ).toThrow(TemplateError);
  });
});
