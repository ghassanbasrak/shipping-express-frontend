/** Public tracking must work even when a saved account/session is unavailable. */
export const isPublicTrackingRoute = (pathname: string) =>
  /^\/tracking\/?$/.test(pathname) ||
  /^\/track\/[^/]+\/[^/]+\/?$/.test(pathname);
