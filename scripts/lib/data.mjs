// Fetches contribution + profile data. GraphQL with a token (Actions' GITHUB_TOKEN is enough),
// falling back to the public contributions calendar page when GraphQL is unavailable.
const UA = { 'User-Agent': 'profile-readme-generator' };

async function graphql(query, variables, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { ...UA, Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`graphql: ${res.status} ${JSON.stringify(json.errors || json).slice(0, 300)}`);
  return json.data;
}

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

async function viaGraphQL(login, token) {
  const q = `query($login:String!){user(login:$login){createdAt followers{totalCount}
    repositories(ownerAffiliations:OWNER, privacy:PUBLIC){totalCount}
    contributionsCollection{totalCommitContributions restrictedContributionsCount
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}`;
  const d = await graphql(q, { login }, token);
  const u = d.user;
  const days = u.contributionsCollection.contributionCalendar.weeks.flatMap((w) => w.contributionDays)
    .map((x) => ({ date: x.date, count: x.contributionCount, level: LEVEL[x.contributionLevel] ?? 0 }));
  // all-time total, one query per year since the account was created
  let allTime = 0;
  const start = new Date(u.createdAt).getUTCFullYear(), now = new Date().getUTCFullYear();
  for (let y = start; y <= now; y++) {
    const yq = `query($login:String!,$from:DateTime!,$to:DateTime!){user(login:$login){contributionsCollection(from:$from,to:$to){contributionCalendar{totalContributions}}}}`;
    const r = await graphql(yq, { login, from: `${y}-01-01T00:00:00Z`, to: `${y}-12-31T23:59:59Z` }, token);
    allTime += r.user.contributionsCollection.contributionCalendar.totalContributions;
  }
  return { source: 'graphql', createdAt: u.createdAt, followers: u.followers.totalCount, publicRepos: u.repositories.totalCount, days, allTime };
}

async function viaCalendarPage(login) {
  const res = await fetch(`https://github.com/users/${login}/contributions`, { headers: UA });
  if (!res.ok) throw new Error(`calendar page: ${res.status}`);
  const html = await res.text();
  const tips = {};
  for (const m of html.matchAll(/<tool-tip[^>]*for="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) tips[m[1]] = m[2];
  const days = [];
  for (const m of html.matchAll(/<td[^>]*class="ContributionCalendar-day"[^>]*>/g)) {
    const td = m[0];
    const date = td.match(/data-date="([^"]+)"/)?.[1];
    const level = +(td.match(/data-level="(\d)"/)?.[1] ?? 0);
    const id = td.match(/id="([^"]+)"/)?.[1];
    const tip = tips[id] || '';
    const c = tip.match(/^(\d+|No) contribution/);
    if (date) days.push({ date, level, count: c ? (c[1] === 'No' ? 0 : +c[1]) : level });
  }
  days.sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!days.length) throw new Error('calendar page: no days parsed');
  return { source: 'calendar-page', days };
}

async function viaRest(login, token) {
  const res = await fetch(`https://api.github.com/users/${login}`, { headers: { ...UA, ...(token ? { Authorization: `Bearer ${token}` } : {}) } });
  if (!res.ok) throw new Error(`rest user: ${res.status}`);
  const u = await res.json();
  return { createdAt: u.created_at, followers: u.followers, publicRepos: u.public_repos };
}

export async function loadData(login, token) {
  let gql = null, page = null;
  if (token) {
    try { gql = await viaGraphQL(login, token); } catch (e) { console.warn(`GraphQL unavailable: ${e.message}`); }
  }
  try { page = await viaCalendarPage(login); } catch (e) { console.warn(`calendar page unavailable: ${e.message}`); }
  if (!gql && !page) throw new Error('no contribution data from GraphQL or the calendar page');
  const sum = (d) => d.days.reduce((a, x) => a + x.count, 0);
  if (gql && page && sum(page) > sum(gql)) {
    // the public calendar includes private contribution counts when they are shared on the profile
    gql.days = page.days; gql.source = 'graphql+calendar-page';
  }
  const data = gql || page;
  if (!data.createdAt) {
    try { Object.assign(data, await viaRest(login, token)); } catch (e) { console.warn(e.message); }
  }
  return data;
}

// Derived numbers shared by the cards
export function summarize(raw, today = new Date()) {
  const days = raw.days.filter((d) => d.date <= today.toISOString().slice(0, 10)).map((d) => ({ ...d }));
  // lvl 0..4 for every day: GitHub's own level when we have it, else quartiles of the non-zero days
  const nz = days.map((d) => d.count).filter((c) => c > 0).sort((a, b) => a - b);
  const q = (p) => nz[Math.min(nz.length - 1, Math.floor(p * nz.length))] ?? 0;
  const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
  for (const d of days) d.lvl = d.level ?? (d.count === 0 ? 0 : d.count <= q1 ? 1 : d.count <= q2 ? 2 : d.count <= q3 ? 3 : 4);
  const total = days.reduce((a, d) => a + d.count, 0);
  let cur = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) cur++;
    else if (i === days.length - 1) continue; // today not started yet doesn't break the streak
    else break;
  }
  let best = 0, run = 0;
  for (const d of days) { run = d.count > 0 ? run + 1 : 0; best = Math.max(best, run); }
  const top = days.reduce((a, d) => (d.count > a.count ? d : a), { count: -1 });
  const month = today.toISOString().slice(0, 7);
  const thisMonth = days.filter((d) => d.date.startsWith(month)).reduce((a, d) => a + d.count, 0);
  const created = raw.createdAt ? new Date(raw.createdAt) : null;
  const dayN = created ? Math.floor((today - created) / 86400000) : null;
  let level = null, xp = null;
  if (created) {
    let years = today.getUTCFullYear() - created.getUTCFullYear();
    const anniv = new Date(Date.UTC(today.getUTCFullYear(), created.getUTCMonth(), created.getUTCDate()));
    if (today < anniv) years--;
    const last = new Date(Date.UTC(created.getUTCFullYear() + years, created.getUTCMonth(), created.getUTCDate()));
    const next = new Date(Date.UTC(created.getUTCFullYear() + years + 1, created.getUTCMonth(), created.getUTCDate()));
    level = years; xp = (today - last) / (next - last);
  }
  // calendar weeks (Sunday first, like GitHub's graph), last 7 days, today
  const weeks = [];
  for (const d of days) {
    const dow = new Date(d.date + 'T00:00:00Z').getUTCDay();
    if (!weeks.length || dow === 0) weeks.push({ start: d.date, count: 0, days: [] });
    const w = weeks[weeks.length - 1];
    w.count += d.count; w.days.push(d);
  }
  const last7 = days.slice(-7).reduce((a, d) => a + d.count, 0);
  const todayCount = days.length ? days[days.length - 1].count : 0;
  const bestWeek = weeks.reduce((a, w) => (w.count > a.count ? w : a), { count: -1 });
  return {
    days, total, currentStreak: cur, longestStreak: best, bestDay: top,
    activeDays: days.filter((d) => d.count > 0).length, thisMonth,
    weeks, last7, today: todayCount, bestWeek,
    created, dayN, level, xp, allTime: raw.allTime ?? null,
    publicRepos: raw.publicRepos ?? null, followers: raw.followers ?? null, source: raw.source,
  };
}
