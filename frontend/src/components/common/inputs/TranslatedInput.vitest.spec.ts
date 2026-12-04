import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import TranslatedInput from '@/components/common/inputs/TranslatedInput.vue';
import { installQuasarPlugin } from '@/../test/vitest/utils/quasar';
import { flushPromises, type VueWrapper } from '@vue/test-utils';

const translateText = vi.fn();
vi.mock('@/services/APIService', () => ({
  useAPIService: () => ({
    fetchTranslationStatus: () => Promise.resolve({ available: true }),
    translateText,
  }),
}));

installQuasarPlugin();

beforeEach(() => {
  setActivePinia(createPinia());
  translateText.mockReset();
  // Adding a language translates into it; no test needs a result by default.
  translateText.mockResolvedValue({});
});

// The menu is teleported to the body, outside the wrapper.
async function openAddMenu(wrapper: VueWrapper) {
  await wrapper.find('[data-test="add-translation-button"]').trigger('click');
  await flushPromises();
}

function menuItem(locale: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-test="add-translation-${locale}"]`,
  );
}

async function addLanguage(wrapper: VueWrapper, locale: string) {
  await openAddMenu(wrapper);
  menuItem(locale)!.click();
  await flushPromises();
}

describe('TranslatedInput', () => {
  it('should mount', () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: '',
      },
    });

    expect(wrapper.exists()).toBeTruthy();
  });

  it('should set a single string', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(1);

    await inputs[0]!.setValue('Test Value 1');
    expect(wrapper.props().modelValue).toEqual({ default: 'Test Value 1' });
  });

  it('should set a single number for every group', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        modelModifiers: {
          number: true,
        },
        perGroup: true,
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(1);

    await inputs[0]!.setValue(42);
    expect(wrapper.props().modelValue).toBe(42);
  });

  it('should set multiple strings', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        locales: ['de', 'fr'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(2);

    await inputs[0]!.setValue('Test Value de');
    await inputs[1]!.setValue('Test Value fr');

    expect(wrapper.props().modelValue).toHaveProperty('de', 'Test Value de');
    expect(wrapper.props().modelValue).toHaveProperty('fr', 'Test Value fr');
  });

  it('should set multiple numbers', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        modelModifiers: {
          number: true,
        },
        type: 'number' as const,
        countries: ['de', 'fr'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(2);

    await inputs[0]!.setValue(42);
    await inputs[1]!.setValue(0);

    expect(wrapper.props().modelValue).toHaveProperty('de', 42);
    expect(wrapper.props().modelValue).toHaveProperty('fr', 0);
  });

  it('should preserve data when translations are disabled', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        locales: ['de', 'fr'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    await inputs[0]!.setValue('Test Value de');
    await inputs[1]!.setValue('Test Value fr');

    await wrapper.find('button[aria-label="action.disable"]').trigger('click');

    expect(wrapper.props().modelValue).toEqual({ default: 'Test Value de' });
  });

  it('should not rewrite a value the parent replaces', async () => {
    const onUpdate = vi.fn();
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: { de: 'Bergwochen', en: 'Mountain Weeks' },
        locales: ['de'],
        'onUpdate:modelValue': onUpdate,
      },
    });

    await wrapper.setProps({
      modelValue: { de: 'Bergwochen', en: 'Mountain Weeks' },
    });
    await flushPromises();

    expect(onUpdate).not.toHaveBeenCalled();
  });

  it('should edit untranslated text in the single input', () => {
    const wrapper = mount(TranslatedInput, {
      props: { modelValue: { default: 'Camp' }, locales: ['de', 'fr'] },
    });

    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(1);
    expect(inputs[0]!.element.value).toBe('Camp');
  });

  it('should drop the untranslated text when translations are enabled', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: { default: 'Camp' },
        locales: ['de', 'fr'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    await wrapper.find('button[aria-label="action.enable"]').trigger('click');
    // Enabling auto-translates the empty locales, locking them meanwhile.
    await flushPromises();
    const inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(2);

    await inputs[1]!.setValue('Camp FR');
    expect(wrapper.props().modelValue).toMatchObject({ fr: 'Camp FR' });
    expect(wrapper.props().modelValue).not.toHaveProperty('default');
  });

  it('should store only the locales with text', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: { de: 'Lager', fr: 'Camp' },
        locales: ['de', 'fr'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    await inputs[1]!.setValue('');
    expect(wrapper.props().modelValue).toEqual({ de: 'Lager' });

    await inputs[0]!.setValue(' ');
    expect(wrapper.props().modelValue).toBeNull();
  });

  it('should fill the locales without text from untranslated text next to translations', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: { default: 'Camp', fr: 'Camp FR' },
        locales: ['de', 'fr'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    const inputs = wrapper.findAll('input');
    expect(inputs.map((input) => input.element.value)).toEqual([
      'Camp',
      'Camp FR',
    ]);

    await inputs[1]!.setValue('Camp FR 2');
    expect(wrapper.props().modelValue).toEqual({
      de: 'Camp',
      fr: 'Camp FR 2',
    });
  });

  // Mirrors how the event edit/create forms use this component for
  // `maxParticipants`: a per-locale (per-country) number that isn't language
  // text, so `noTranslation` suppresses the auto-translate action while the
  // toggle itself stays available whenever the event has multiple countries.
  it('should show the toggle for a no-translation numeric field with multiple locales', () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        modelModifiers: {
          number: true,
        },
        type: 'number' as const,
        countries: ['de', 'fr'],
        noTranslation: true,
      },
    });

    expect(wrapper.find('button[aria-label="action.disable"]').exists()).toBe(
      true,
    );
  });

  it('should switch a no-translation numeric field between a shared number and per-locale numbers', async () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        modelModifiers: {
          number: true,
        },
        type: 'number' as const,
        countries: ['de', 'fr'],
        perGroup: true,
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });

    // Starts per-locale (the model is unset, which defaults translations on).
    let inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(2);

    await inputs[0]!.setValue(5);
    await inputs[1]!.setValue(3);
    expect(wrapper.props().modelValue).toStrictEqual({ de: 5, fr: 3 });

    // Toggling off collapses to a single shared number, seeded from the first
    // filled locale.
    await wrapper.find('button[aria-label="action.disable"]').trigger('click');
    expect(wrapper.props().modelValue).toBe(5);

    inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(1);
    await inputs[0]!.setValue(10);
    expect(wrapper.props().modelValue).toBe(10);

    // Toggling back on restores per-locale editing.
    await wrapper.find('button[aria-label="action.enable"]').trigger('click');
    inputs = wrapper.findAll('input');
    expect(inputs.length).toBe(2);
  });

  it('should translate country keys in the language spoken there', async () => {
    translateText.mockResolvedValue({ cs: 'Ahoj' });
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: { de: 'Hallo' },
        countries: ['de', 'cz', 'gb'],
        'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
      },
    });
    await flushPromises();

    // Rendered in key order, so the first action belongs to `cz`.
    await wrapper.find('.translate-action').trigger('click');
    await flushPromises();

    expect(translateText).toHaveBeenCalledWith('Hallo', ['cs'], 'de');
    expect(wrapper.props().modelValue).toStrictEqual({
      de: 'Hallo',
      cz: 'Ahoj',
    });
  });

  it('should show every language without the add menu by default', () => {
    const wrapper = mount(TranslatedInput, {
      props: {
        modelValue: undefined,
        locales: ['de', 'fr', 'pl'],
      },
    });

    expect(wrapper.findAll('input')).toHaveLength(3);
    expect(wrapper.find('[data-test="add-translation"]').exists()).toBe(false);
    expect(wrapper.find('[data-test^="remove-translation-"]').exists()).toBe(
      false,
    );
  });

  describe('adding languages one at a time', () => {
    it('should show the default language and offer the others in a menu', async () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: undefined,
          addLanguages: true,
          locales: ['de', 'fr', 'pl'],
        },
      });

      expect(wrapper.findAll('input')).toHaveLength(1);
      // One button, however many languages there are.
      expect(
        wrapper.findAll('[data-test="add-translation-button"]'),
      ).toHaveLength(1);

      await openAddMenu(wrapper);
      expect(menuItem('de')).toBeNull();
      expect(menuItem('fr')).not.toBeNull();
      expect(menuItem('pl')).not.toBeNull();
      wrapper.unmount();
    });

    it('should show every language that already has text', () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: { de: 'Hallo', pl: 'Cześć' },
          addLanguages: true,
          locales: ['de', 'fr', 'pl'],
        },
      });

      expect(wrapper.findAll('input')).toHaveLength(2);
    });

    it('should remove an added language with its text, but not the default', async () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: { de: 'Hallo', pl: 'Cześć' },
          addLanguages: true,
          locales: ['de', 'fr', 'pl'],
          'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
        },
      });

      expect(wrapper.find('[data-test="remove-translation-de"]').exists()).toBe(
        false,
      );
      await wrapper
        .find('[data-test="remove-translation-pl"]')
        .trigger('click');

      expect(wrapper.findAll('input')).toHaveLength(1);
      expect(wrapper.props().modelValue).toStrictEqual({ de: 'Hallo' });
    });

    it('should remove an added language that has no text yet', async () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: { de: 'Hallo' },
          addLanguages: true,
          locales: ['de', 'fr'],
        },
      });

      await addLanguage(wrapper, 'fr');
      expect(wrapper.findAll('input')).toHaveLength(2);

      await wrapper
        .find('[data-test="remove-translation-fr"]')
        .trigger('click');
      expect(wrapper.findAll('input')).toHaveLength(1);
      wrapper.unmount();
    });

    it('should add a language below those already shown', async () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: { de: 'Hallo' },
          // In this order pl would sit above de; added, it goes below.
          addLanguages: true,
          locales: ['fr', 'pl', 'de'],
        },
      });

      await addLanguage(wrapper, 'pl');

      const removable = wrapper
        .findAll('[data-test^="remove-translation-"]')
        .map((button) => button.attributes('data-test'));
      expect(removable).toEqual([
        'remove-translation-de',
        'remove-translation-pl',
      ]);
      wrapper.unmount();
    });

    it('should translate into a language as it is added', async () => {
      translateText.mockResolvedValue({ fr: 'Bonjour' });
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: { de: 'Hallo' },
          addLanguages: true,
          locales: ['de', 'fr'],
          'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
        },
      });
      await flushPromises();

      await addLanguage(wrapper, 'fr');

      expect(translateText).toHaveBeenCalledWith('Hallo', ['fr'], 'de');
      expect(wrapper.props().modelValue).toStrictEqual({
        de: 'Hallo',
        fr: 'Bonjour',
      });
    });

    it('should keep a language whose text is cleared by typing', async () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: { de: 'Hallo', pl: 'Cześć' },
          addLanguages: true,
          locales: ['de', 'fr', 'pl'],
          'onUpdate:modelValue': (e) => wrapper.setProps({ modelValue: e }),
        },
      });

      await wrapper.findAll('input')[1]!.setValue('');
      expect(wrapper.findAll('input')).toHaveLength(2);
    });

    it('should list every group for values per country', () => {
      const wrapper = mount(TranslatedInput, {
        props: {
          modelValue: undefined,
          addLanguages: true,
          countries: ['de', 'fr', 'pl'],
        },
      });

      expect(wrapper.findAll('input')).toHaveLength(3);
      expect(wrapper.find('[data-test="add-translation"]').exists()).toBe(
        false,
      );
    });
  });
});
