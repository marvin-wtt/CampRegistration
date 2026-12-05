import { defineBoot } from '#q-app';
import '@inscriva/common/form';
// English is built in; the rest match the app's locales.
import 'survey-core/i18n/german';
import 'survey-core/i18n/french';
import 'survey-core/i18n/polish';
import 'survey-core/i18n/czech';
import { slk } from 'survey-core';
import { publicConfig } from '@/utils/publicConfig';
// Bridges MD3 onto the SurveyJS design tokens. SurveyJS stamps
// `sjs-theme-overrides` on every survey root and on the Survey Creator root, so
// importing the stylesheet is all it takes to re-skin both.
import '@/lib/surveyJs/theme/md3-adapter.scss';

export default defineBoot(() => {
  // Without a key the form editor shows SurveyJS's license banner.
  const licenseKey = publicConfig().surveyJsLicenseKey;
  if (licenseKey) {
    slk(licenseKey);
  }
});
