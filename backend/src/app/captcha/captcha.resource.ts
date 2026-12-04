import type { CaptchaClientConfig } from '@inscriva/common/captcha';
import { JsonResource } from '#core/resource/JsonResource';

export class CaptchaConfigResource extends JsonResource<
  CaptchaClientConfig,
  CaptchaClientConfig
> {
  transform(): CaptchaClientConfig {
    return this.data;
  }
}
