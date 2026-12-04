import express from 'express';
import { staticLimiter } from '#core/rate-limit/limiters';
import { defaultShellContext, renderShell } from '#core/seo/shell';
import { spaIndexPath, spaPath } from '#utils/paths';
import webRoutes from '#routes/web';

const router = express.Router();

router.use(staticLimiter);

// public content
router.use(express.static('public'));

// Serve frontend content. `index: false`: the shell is a template, never sent
// as-is — `/` falls through like every other page path and is rendered below.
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

// Respond all other get requests with the shell, rendered with the default
// head (`#core/seo/shell`).
router.get('*splat', async (_req, res) => {
  const html = await renderShell(defaultShellContext());
  if (html === null) {
    res.sendFile(spaIndexPath());
    return;
  }

  res
    .type('html')
    // Revalidate on every visit, as `sendFile` did: the shell names the
    // current bundle, so a stale copy would load assets a deploy removed.
    .set('Cache-Control', 'no-cache')
    .send(html);
});

export default router;
