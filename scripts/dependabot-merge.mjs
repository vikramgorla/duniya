// Merges Dependabot's pull requests by themselves (.github/workflows/dependabot-merge.yml).
// Patch and minor updates merge once all required checks passed on a branch that is up to date with main; a major update
// of an npm package waits for a person, with one comment saying why. main accepts only branches that are up to date, so
// after one merge the next branch is updated here and its checks are started again (GitHub starts no checks by itself
// for a push made with the workflow's token). One pull request moves per run; the end of its checks starts the next run.
// Usage: GH_TOKEN=… GITHUB_REPOSITORY=owner/name node scripts/dependabot-merge.mjs
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const BOT = 'dependabot[bot]';
const CHECK_WORKFLOWS = ['ci.yml', 'codeql.yml'];
const WAITS_MARK = '<!-- dependabot-merge: waits -->';
const REQUEST_MS = 30 * 1000;

const ruleset = JSON.parse(readFileSync(resolve(import.meta.dirname, '../.github/rulesets/main-protection.json'), 'utf8'));
const REQUIRED = ruleset.rules.find((r) => r.type === 'required_status_checks').parameters.required_status_checks.map((c) => c.context);

/** GitHub's REST API for one repository; `request` is replaced in tests. */
function restClient(repo, token) {
  return async (method, path, body) => {
    const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
      method, signal: AbortSignal.timeout(REQUEST_MS), body: body && JSON.stringify(body),
      headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'content-type': 'application/json' },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${data.message || ''}`.trim());
    return data;
  };
}

const majorOf = (version) => version.replace(/^v/, '').split('.')[0];
/** A single npm package going to a new major version (groups hold patch and minor updates; actions are always taken). */
export function needsPerson({ title, branch }) {
  if (branch.startsWith('dependabot/github_actions/')) return false;
  const jump = title.match(/ from (\S+) to (\S+)/);
  return !!jump && majorOf(jump[1]) !== majorOf(jump[2]);
}

/** 'passed', 'failed' or 'pending': the newest run of every required check on this commit. */
export function checksState(runs) {
  const newest = new Map();
  for (const r of [...runs].sort((a, b) => a.id - b.id)) newest.set(r.name, r);
  const states = REQUIRED.map((name) => newest.get(name)?.conclusion || 'pending');
  if (states.every((s) => s === 'success')) return 'passed';
  return states.includes('pending') ? 'pending' : 'failed';
}

async function sayItWaits(request, number, why) {
  const comments = await request('GET', `/issues/${number}/comments?per_page=100`);
  if (comments.some((c) => c.body.includes(WAITS_MARK))) return;
  await request('POST', `/issues/${number}/comments`, { body: `${why}\n${WAITS_MARK}` });
}

async function bringUpToDate(request, pr) {
  await request('PUT', `/pulls/${pr.number}/update-branch`, { expected_head_sha: pr.head.sha });
  for (const file of CHECK_WORKFLOWS) await request('POST', `/actions/workflows/${file}/dispatches`, { ref: pr.head.ref });
}

/** Look at one pull request and do its next step. Returns what happened, in words. */
async function step(request, pr) {
  if (needsPerson({ title: pr.title, branch: pr.head.ref })) {
    await sayItWaits(request, pr.number, 'A new major version of a library is not merged by itself. Read its changelog, run the app with it, then merge.');
    return 'waits for a person';
  }
  const { check_runs: runs } = await request('GET', `/commits/${pr.head.sha}/check-runs?per_page=100`);
  const checks = checksState(runs);
  if (checks !== 'passed') return `checks ${checks}`;
  const { behind_by: behind } = await request('GET', `/compare/main...${pr.head.sha}`);
  if (behind) { await bringUpToDate(request, pr); return 'updated'; }
  await request('PUT', `/pulls/${pr.number}/merge`, {
    merge_method: 'squash', sha: pr.head.sha, commit_title: `${pr.title} (#${pr.number})`, commit_message: 'Dependency update, merged after all required checks passed.',
  });
  return 'merged';
}

/** One run: pull requests in order until one was merged or updated (the others are then out of date). */
export async function mergeDependabot(request, log = console.log) {
  const open = (await request('GET', '/pulls?state=open&base=main&sort=created&direction=asc&per_page=50')).filter((pr) => pr.user.login === BOT);
  for (const pr of open) {
    let result;
    try { result = await step(request, pr); } catch (e) {
      result = `could not: ${e.message}`;
      await sayItWaits(request, pr.number, 'This could not be merged automatically; please merge it by hand (the workflow run "Dependabot merge" says why).');
    }
    log(`#${pr.number} ${pr.title}: ${result}`);
    if (result === 'merged' || result === 'updated') return;
  }
}

if (process.argv[1] === import.meta.filename) await mergeDependabot(restClient(process.env.GITHUB_REPOSITORY, process.env.GH_TOKEN));
