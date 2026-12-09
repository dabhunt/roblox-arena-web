export const site = {
  name: 'Roblox Arena',
  domain: 'robloxarena.com',
  url: 'https://robloxarena.com',
  description:
    'Best Roblox fighting games, battle royale lists, and party-competitive picks, with daily guides on what is worth queuing next.',
  locale: 'en_US',
  twitter: '',
} as const;

export const rps = {
  name: 'Rock Paper Switchers',
  placeId: '78680907788584',
  universeId: '10780698898',
  slug: 'rock-paper-switchers',
  robloxUrl: 'https://www.roblox.com/games/78680907788584/Rock-Paper-Switchers',
  shortBlurb:
    'A mind-game battle royale where every fight is rock, paper, scissors with pure reads and zero aim tax.',
  genres: ['Fighting', 'Battle Royale', 'Party', 'Competitive'] as const,
  status: 'new' as const,
};

export function rpsPlayUrl(campaign = 'new_trending') {
  const u = new URL(rps.robloxUrl);
  u.searchParams.set('utm_source', 'robloxarena');
  u.searchParams.set('utm_medium', 'web');
  u.searchParams.set('utm_campaign', campaign);
  return u.toString();
}

export const nav = [
  { href: '/', label: 'Home' },
  { href: '/blog/', label: 'Blog' },
  { href: '/games/', label: 'Games' },
  { href: '/top/', label: 'Top Lists' },
  { href: '/about/', label: 'About' },
] as const;
