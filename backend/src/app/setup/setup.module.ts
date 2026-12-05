import type { AppModule, AppRouter, BindOptions } from '#core/base/AppModule';
import { SetupRouter } from '#app/setup/setup.routes';
import { SetupController } from '#app/setup/setup.controller';
import { SetupService } from '#app/setup/setup.service';
import { resolve } from '#core/ioc/container';
import { generateWebUrl } from '#utils/url';
import logger from '#core/logger';

export class SetupModule implements AppModule {
  bindContainers(options: BindOptions) {
    options.bind(SetupService).toSelf().inSingletonScope();
    options.bind(SetupController).toSelf().inSingletonScope();
  }

  registerApiRoutes(router: AppRouter): void {
    router.useRouter('/setup', new SetupRouter());
  }

  async ready(): Promise<void> {
    const service = resolve(SetupService);
    const isSetupRequired = await service.isSetupRequired();
    if (!isSetupRequired) {
      return;
    }

    const token = service.issueToken();
    const url = generateWebUrl('setup', {}, { token });

    // Warn, not info: it must survive `LOG_LEVEL=warn`, yet stay below the
    // error level that reaches error tracking. One entry per line, so the
    // banner stays readable in the JSON production format too.
    const rule = '='.repeat(72);
    for (const line of [
      rule,
      'SETUP REQUIRED - this instance has no administrator yet.',
      `Create one at: ${url}`,
      `Setup token:   ${token}`,
      'The token is valid until this process restarts.',
      rule,
    ]) {
      logger.warn(line);
    }
  }
}
