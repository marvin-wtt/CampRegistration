import { afterAll, describe, it } from 'vitest';
import { request } from '../utils/request.js';

const resetEnvVariables = () => {
  delete process.env.MAINTENANCE_MODE;
};

describe('maintenance', () => {
  afterAll(resetEnvVariables);

  it('should respond with `503` status code when maintenance mode is enabled', async () => {
    process.env.MAINTENANCE_MODE = 'true';

    await request().get(`/api/v1/events`).expect(503);
  });

  it('should keep the health check up when maintenance mode is enabled', async () => {
    process.env.MAINTENANCE_MODE = 'true';

    await request().get(`/api/v1/health`).expect(200);
  });

  it('should respond with `200` status code when maintenance mode is disabled', async () => {
    process.env.MAINTENANCE_MODE = 'false';

    await request().get(`/api/v1/events`).expect(200);
  });

  it('should respond with `200` status code when maintenance mode is not set', async () => {
    delete process.env.MAINTENANCE_MODE;

    await request().get(`/api/v1/events`).expect(200);
  });
});
