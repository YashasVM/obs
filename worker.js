export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/obs') {
      return Response.redirect(`${url.origin}/obs/`, 301);
    }

    const strippedPath = url.pathname.startsWith('/obs/')
      ? url.pathname.slice(4)
      : url.pathname;

    if (strippedPath === '/api/health') {
      return Response.json({ ok: true, app: 'yashas-obs-scenes', demo: true });
    }
    if (strippedPath === '/api/stream') {
      return Response.json({ videoId: '', streamUrl: '', updatedAt: '' });
    }
    if (strippedPath === '/api/chat') {
      return Response.json({ ok: true, status: 'demo', messages: [] });
    }
    if (strippedPath === '/api/now-playing') {
      return Response.json({ playing: false, title: '', artist: '' });
    }
    if (strippedPath === '/api/recording/state') {
      return Response.json({
        title: 'building in public',
        subtitle: "a closer look at what we're shipping next",
        tag: 'DEVLOG',
        episode: '01',
        outroTitle: 'thanks for watching',
        outroSub: 'subscribe & catch the next build',
        topic: '@yvm204',
        accent: 'ember',
        triggerSeq: 0,
        trigger: null,
      });
    }

    const assetUrl = new URL(request.url);
    assetUrl.pathname = strippedPath;
    return env.ASSETS.fetch(new Request(assetUrl, request));
  },
};
