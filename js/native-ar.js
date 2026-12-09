// Fallback AR using the phone's own AR apps (no web UI is possible inside them).
// The scaling choice made before opening is passed to the app.

const absoluteUrl = (url) => new URL(url, window.location.href).toString();

// iOS: Apple AR Quick Look
export function openQuickLook(usdzUrl, scalingEnabled) {
  const anchor = document.createElement('a');
  anchor.setAttribute('rel', 'ar');
  // Quick Look requires an <img> child for rel="ar" links
  anchor.appendChild(document.createElement('img'));
  anchor.href = `${absoluteUrl(usdzUrl)}#allowsContentScaling=${scalingEnabled ? 1 : 0}`;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  setTimeout(() => anchor.remove(), 1000);
}

// Android: Google Scene Viewer
export function openSceneViewer(glbUrl, scalingEnabled, title) {
  const params = new URLSearchParams({
    file: absoluteUrl(glbUrl),
    mode: 'ar_preferred',
    title: title || '',
  });
  if (!scalingEnabled) params.set('resizable', 'false');

  const fallback = encodeURIComponent(window.location.href);
  const intent =
    `intent://arvr.google.com/scene-viewer/1.2?${params.toString()}` +
    `#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;` +
    `S.browser_fallback_url=${fallback};end;`;
  window.location.href = intent;
}
