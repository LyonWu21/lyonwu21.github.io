export interface NavItem {
  title: string;
  url: string;
}

export const SITE = {
  title: 'Yuto.',
  tagline: '记录科研、技术探索与生活',
  description: 'Yuto 的个人主页与博客 — 人工智能与计算机科学研究生，记录科研、项目、技术笔记与生活。',
  url: 'https://lyonwu21.github.io',
  lang: 'zh-CN',
} as const;

export const AUTHOR = {
  name: 'Yuto',
  fullName: 'Yuto Kirishima',
  role: '人工智能与计算机科学研究生',
  bio: '关注人工智能与计算机科学。在这里记录技术探索、工程实践，以及生活中值得记住的事情。',
  github: 'LyonWu21',
  email: '',
} as const;

export const NAVIGATION: NavItem[] = [
  { title: 'Home', url: '/' },
  { title: 'Articles', url: '/articles/' },
  { title: 'Projects', url: '/projects/' },
  { title: 'Library', url: '/library/' },
  { title: 'Now', url: '/now/' },
  { title: 'About', url: '/about/' },
];

export const ARTICLE_CATEGORIES = ['Research', 'Notes', 'Life'] as const;
export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export const MEDIA_TYPES = ['book', 'screen', 'game', 'music'] as const;
export type MediaType = (typeof MEDIA_TYPES)[number];

export const MEDIA_TYPE_META: Record<MediaType, { label: string; zh: string }> = {
  book: { label: 'Books', zh: '书' },
  screen: { label: 'Screen', zh: '影视' },
  game: { label: 'Games', zh: '游戏' },
  music: { label: 'Music', zh: '音乐' },
};

export const MEDIA_STATUSES = ['in-progress', 'done', 'wishlist'] as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[number];
