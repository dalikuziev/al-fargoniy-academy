export const COURSES = [
  {
    slug: 'backend',
    name: 'Backend',
    category: 'IT & Dasturlash',
    description: "Python asoslari, Telegram botlar yaratish va zamonaviy server tizimlari",
    accent: 'from-indigo-600 to-blue-600',
    iconBg: 'bg-indigo-50 text-indigo-600 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-400 dark:border-indigo-800/60',
    ringHover: 'hover:border-indigo-300 dark:hover:border-indigo-700',
    iconName: 'Server',
  },
  {
    slug: 'biologiya',
    name: 'Biologiya',
    category: 'Tabiiy fanlar',
    description: "Tibbiyot yo'nalishlari va oliy o'quv yurtlariga tizimli tayyorgarlik",
    accent: 'from-emerald-600 to-teal-600',
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800/60',
    ringHover: 'hover:border-emerald-300 dark:hover:border-emerald-700',
    iconName: 'Dna',
  },
  {
    slug: 'frontend',
    name: 'Frontend',
    category: 'IT & Veb dasturlash',
    description: "HTML, CSS, JavaScript va interaktiv zamonaviy veb-ilovalar yaratish",
    accent: 'from-violet-600 to-purple-600',
    iconBg: 'bg-violet-50 text-violet-600 border-violet-200/80 dark:bg-violet-950/60 dark:text-violet-400 dark:border-violet-800/60',
    ringHover: 'hover:border-violet-300 dark:hover:border-violet-700',
    iconName: 'Code2',
  },
  {
    slug: 'ingliz-tili',
    name: 'Ingliz tili',
    category: 'Xorijiy tillar',
    description: "General English, grammatika, so'zlashuv va IELTS ga puxta tayyorlov",
    accent: 'from-sky-600 to-cyan-600',
    iconBg: 'bg-sky-50 text-sky-600 border-sky-200/80 dark:bg-sky-950/60 dark:text-sky-400 dark:border-sky-800/60',
    ringHover: 'hover:border-sky-300 dark:hover:border-sky-700',
    iconName: 'Globe',
  },
  {
    slug: 'matematika',
    name: 'Matematika',
    category: 'Aniq fanlar',
    description: "Maktab dasturi, mantiqiy masalalar va test imtihonlariga chuqur tayyorlov",
    accent: 'from-amber-500 to-orange-600',
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800/60',
    ringHover: 'hover:border-amber-300 dark:hover:border-amber-700',
    iconName: 'Calculator',
  },
  {
    slug: 'ona-tili',
    name: 'Ona tili',
    category: 'Filologiya',
    description: "O'zbek tili grammatikasi, adabiyot va test sinovlariga tayyorgarlik",
    accent: 'from-rose-600 to-pink-600',
    iconBg: 'bg-rose-50 text-rose-600 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-400 dark:border-rose-800/60',
    ringHover: 'hover:border-rose-300 dark:hover:border-rose-700',
    iconName: 'BookText',
  },
  {
    slug: 'rus-tili',
    name: 'Rus tili',
    category: 'Xorijiy tillar',
    description: "Erkin muloqot amaliyoti, to'g'ri talaffuz va amaliy rus tili grammatikasi",
    accent: 'from-blue-600 to-indigo-600',
    iconBg: 'bg-blue-50 text-blue-600 border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800/60',
    ringHover: 'hover:border-blue-300 dark:hover:border-blue-700',
    iconName: 'Languages',
  },
  {
    slug: 'savodxonlik',
    name: 'Savodxonlik',
    category: 'Kompyuter & Ofis',
    description: "Kompyuter asoslari, Word, Excel va zamonaviy raqamli ko'nikmalar",
    accent: 'from-teal-600 to-emerald-600',
    iconBg: 'bg-teal-50 text-teal-600 border-teal-200/80 dark:bg-teal-950/60 dark:text-teal-400 dark:border-teal-800/60',
    ringHover: 'hover:border-teal-300 dark:hover:border-teal-700',
    iconName: 'Monitor',
  },
];

export const COURSE_LABELS = COURSES.reduce(
  (acc, c) => {
    acc[c.slug] = c.name;
    return acc;
  },
  { python: 'Backend' }
);

/**
 * URL yo'nalishidan fanni aniqlash:
 * - '/' -> null (Home page)
 * - '/ona-tili', '/ona-tili/wfwfrew', '/ona-tilidfef8434' -> 'ona-tili'
 * - '/backend', '/backend/...' -> 'backend'
 * - '/hewfh*#@' (noaniq URL) -> null (Home page)
 */
export const getCourseFromUrl = (pathname) => {
  if (typeof window === 'undefined' && !pathname) return null;
  const rawPath = pathname ?? window.location.pathname;
  let decoded = rawPath;
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    decoded = rawPath;
  }
  const cleanPath = decoded.replace(/^\/+/, '').toLowerCase();
  if (!cleanPath) return null;
  if (cleanPath.startsWith('python')) return 'backend';
  const matched = COURSES.find((c) => cleanPath.startsWith(c.slug));
  return matched ? matched.slug : null;
};
