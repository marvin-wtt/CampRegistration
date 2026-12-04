import express from 'express';
import { staticLimiter } from '#core/rate-limit/limiters';
import { injectAppName, loadShell } from '#core/seo/shell';
import { spaIndexPath, spaPath } from '#utils/paths';
import webRoutes from '#routes/web';
import config from '#config/index';

const router = express.Router();

router.use(staticLimiter);

// public content
router.use(express.static('public'));

// Serve frontend content. `index: false`: the shell is never sent as-is — `/`
// falls through like every other page path, so it is named below.
router.use(
  express.static(spaPath(), {
    maxAge: 300000,
    index: false,
  }),
);

// Browser-facing module routes (link previews, ...). After the built assets, so
// a bundle never pays for the router; ahead of the shell below, so a route here
// can claim a path the SPA would otherwise swallow. Anything they decline falls
// through to the shell.
router.use(webRoutes);

// Respond all other get requests with frontend content, named after this
// deployment's `APP_NAME` (`#core/seo/shell`).
router.get('*splat', async (_req, res) => {
  const document = await loadShell();
  if (document === null) {
    res.sendFile(spaIndexPath());
    return;
  }

  res
    .type('html')
    // Revalidate on every visit, as `sendFile` did: the shell names the
    // current bundle, so a stale copy would load assets a deploy removed.
    .set('Cache-Control', 'no-cache')
    .send(injectAppName(document, config.appName));
});

export default router;
