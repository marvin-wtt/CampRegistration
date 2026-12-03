import { Prisma } from '#generated/prisma/client.js';

// Frozen copy of `DEFAULT_LOCALE_KEY` as of this migration.
const DEFAULT_KEY = 'default';

type Json = Prisma.JsonValue;

function isBlank(text: Json | undefined): boolean {
  return typeof text === 'string' && text.trim() === '';
}

/**
 * A bare text becomes untranslated text, and blank entries are dropped: a
 * text is stored with text only. Left without any, an optional text becomes
 * null; a required one keeps its entries, for its editor to ask for text.
 */
function wrap(value: Json | undefined, optional: boolean): Json | undefined {
  const record = typeof value === 'string' ? { [DEFAULT_KEY]: value } : value;
  if (!isObject(record)) {
    return record;
  }

  const entries = Object.entries(record).filter(([, text]) => !isBlank(text));
  if (entries.length > 0) {
    return Object.fromEntries(entries);
  }
  return optional ? null : record;
}

function isObject(value: Json | undefined): value is Prisma.JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** `value` with the named keys wrapped, where it is an object holding them. */
function wrapKeys(
  value: Json | undefined,
  keys: string[],
  optional: boolean,
): Json | undefined {
  if (!isObject(value)) {
    return value;
  }

  const result: Prisma.JsonObject = { ...value };
  for (const key of keys) {
    if (key in result) {
      result[key] = wrap(result[key], optional) ?? null;
    }
  }
  return result;
}

function wrapEach(
  value: Json | undefined,
  keys: string[],
  optional: boolean,
): Json | undefined {
  return Array.isArray(value)
    ? value.map((entry) => wrapKeys(entry, keys, optional) ?? null)
    : value;
}

function tableTemplate(data: Json): Json {
  const template = wrapKeys(data, ['title'], false);
  if (!isObject(template)) {
    return data;
  }

  return {
    ...template,
    columns: wrapEach(template.columns, ['label'], false) ?? [],
  };
}

// An organization's notice and an event's addendum share these fields.
function privacyContent(content: Json): Json {
  // Every privacy text is optional.
  const result = wrapKeys(
    content,
    ['automatedDecisionMakingDetails', 'additional', 'freeText'],
    true,
  );
  if (!isObject(result)) {
    return content;
  }

  const set = (key: string, value: Json | undefined) => {
    if (value !== undefined) {
      result[key] = value;
    }
  };

  set(
    'purposes',
    wrapEach(result.purposes, ['legitimateInterest', 'label'], true),
  );
  set(
    'dataCategories',
    wrapEach(result.dataCategories, ['legalReference', 'label'], true),
  );
  set('recipients', wrapEach(result.recipients, ['label'], true));
  set(
    'thirdCountryTransfers',
    wrapKeys(result.thirdCountryTransfers, ['note'], true),
  );

  const retention = result.retention;
  if (isObject(retention)) {
    set('retention', {
      ...retention,
      exceptions:
        wrapEach(retention.exceptions, ['label', 'reason'], true) ?? [],
    });
  }

  return result;
}

const changed = (before: unknown, after: unknown) =>
  JSON.stringify(before) !== JSON.stringify(after);

// The JSON to write: a database null stays one. Typed loosely, as the column
// types already describe the shape this migration produces.
const json = (value: Json): never =>
  (value === null ? Prisma.DbNull : value) as never;

/**
 * A translatable text was either a bare string or a locale record, possibly
 * with blank entries. Store it as a record of text throughout: untranslated
 * text under `default`, like SurveyJS' localizable strings. Rerunning it
 * changes nothing.
 */
export async function up(tx: Prisma.TransactionClient): Promise<void> {
  const events = await tx.event.findMany({
    select: { id: true, name: true, location: true },
  });
  for (const event of events) {
    const name = wrap(event.name as Json, false) as Json;
    const location = wrap(event.location as Json, true) as Json;
    if (changed(event.name, name) || changed(event.location, location)) {
      await tx.event.update({
        where: { id: event.id },
        data: { name: json(name), location: json(location) },
      });
    }
  }

  const rooms = await tx.room.findMany({ select: { id: true, name: true } });
  for (const room of rooms) {
    const name = wrap(room.name as Json, false) as Json;
    if (changed(room.name, name)) {
      await tx.room.update({
        where: { id: room.id },
        data: { name: json(name) },
      });
    }
  }

  const chores = await tx.chore.findMany({ select: { id: true, name: true } });
  for (const chore of chores) {
    const name = wrap(chore.name as Json, false) as Json;
    if (changed(chore.name, name)) {
      await tx.chore.update({
        where: { id: chore.id },
        data: { name: json(name) },
      });
    }
  }

  const slots = await tx.choreSlot.findMany({
    select: { id: true, name: true },
  });
  for (const slot of slots) {
    const name = wrap(slot.name as Json, false) as Json;
    if (changed(slot.name, name)) {
      await tx.choreSlot.update({
        where: { id: slot.id },
        data: { name: json(name) },
      });
    }
  }

  const items = await tx.programItem.findMany({
    select: { id: true, title: true, details: true, location: true },
  });
  for (const item of items) {
    const title = wrap(item.title as Json, false) as Json;
    const details = wrap(item.details as Json, true) as Json;
    const location = wrap(item.location as Json, true) as Json;
    if (
      changed(item.title, title) ||
      changed(item.details, details) ||
      changed(item.location, location)
    ) {
      await tx.programItem.update({
        where: { id: item.id },
        data: {
          title: json(title),
          details: json(details),
          location: json(location),
        },
      });
    }
  }

  const categories = await tx.financeCategory.findMany({
    select: { id: true, name: true, caption: true },
  });
  for (const category of categories) {
    const name = wrap(category.name as Json, false) as Json;
    const caption = wrap(category.caption as Json, true) as Json;
    if (changed(category.name, name) || changed(category.caption, caption)) {
      await tx.financeCategory.update({
        where: { id: category.id },
        data: { name: json(name), caption: json(caption) },
      });
    }
  }

  const documents = await tx.legalDocument.findMany({
    select: { id: true, content: true },
  });
  for (const document of documents) {
    const content = wrap(document.content as Json, true) as Json;
    if (changed(document.content, content)) {
      await tx.legalDocument.update({
        where: { id: document.id },
        data: { content: json(content) },
      });
    }
  }

  const templates = await tx.tableTemplate.findMany({
    select: { id: true, data: true },
  });
  for (const template of templates) {
    const data = tableTemplate(template.data as Json);
    if (changed(template.data, data)) {
      await tx.tableTemplate.update({
        where: { id: template.id },
        data: { data: json(data) },
      });
    }
  }

  const notices = await tx.privacyNoticeVersion.findMany({
    select: { id: true, content: true },
  });
  for (const notice of notices) {
    const content = privacyContent(notice.content as Json);
    if (changed(notice.content, content)) {
      await tx.privacyNoticeVersion.update({
        where: { id: notice.id },
        data: { content: json(content) },
      });
    }
  }
}
