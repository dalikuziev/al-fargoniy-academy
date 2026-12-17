export const COURSE_LABELS = { backend: 'Backend', python: 'Backend' };

export const getCourseFromUrl = (pathname = globalThis.location?.pathname) => {
  if (!pathname) return null;
  try {
    const slug = decodeURIComponent(pathname).replace(/^\/+/, '').split('/')[0].toLowerCase();
    return slug === 'backend' || slug === 'python' ? 'backend' : null;
  } catch {
    return null;
  }
};
