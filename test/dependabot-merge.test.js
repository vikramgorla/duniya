// Dependabot's pull requests merge by themselves (scripts/dependabot-merge.mjs), against a fake GitHub.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeDependabot, needsPerson, checksState } from '../scripts/dependabot-merge.mjs';

const REQUIRED = ['test', 'quality', 'scripts-and-infra', 'docker', 'analyze'];
const runs = (conclusion = 'success') => REQUIRED.map((name, i) => ({ id: i, name, conclusion }));
const pull = (number, title, more = {}) => ({ number, title, user: { login: 'dependabot[bot]' }, head: { sha: `sha${number}`, ref: `dependabot/npm_and_yarn/x-${number}` }, ...more });

function fakeGitHub({ pulls, checks = {}, behind = {}, refuse = false }) {
  const calls = []; const comments = {};
  const request = async (method, path, body) => {
    if (method !== 'GET') calls.push(`${method} ${path}`);
    if (path.startsWith('/pulls?')) return pulls;
    const sha = path.match(/sha\d+/)?.[0];
    if (path.includes('/check-runs')) return { check_runs: checks[sha] || runs() };
    if (path.startsWith('/compare/')) return { behind_by: behind[sha] || 0 };
    const n = path.match(/^\/issues\/(\d+)\/comments/)?.[1];
    if (n && method === 'GET') return comments[n] || [];
    if (n) (comments[n] ||= []).push(body);
    if (refuse && path.endsWith('/merge')) throw new Error('405 not allowed');
    return {};
  };
  return { request, calls, comments };
}
const run = (gh) => mergeDependabot(gh.request, () => {});

test('a green, up-to-date update merges; one per run; people’s pull requests are left alone', async () => {
  const gh = fakeGitHub({ pulls: [pull(1, 'My work', { user: { login: 'someone' } }), pull(2, 'Bump a from 1.0.0 to 1.1.0'), pull(3, 'Bump b from 2.0.0 to 2.0.1')] });
  await run(gh);
  assert.deepEqual(gh.calls, ['PUT /pulls/2/merge']);
});

test('a branch behind main is updated and its checks are started again; red or running checks wait', async () => {
  const gh = fakeGitHub({ pulls: [pull(1, 'Bump the x group'), pull(2, 'Bump y'), pull(3, 'Bump z')],
    checks: { sha1: runs('failure'), sha2: runs(null) }, behind: { sha3: 2 } });
  await run(gh);
  assert.deepEqual(gh.calls, ['PUT /pulls/3/update-branch', 'POST /actions/workflows/ci.yml/dispatches', 'POST /actions/workflows/codeql.yml/dispatches']);
});

test('a major library update waits for a person and says so once; a refused merge says so too', async () => {
  const gh = fakeGitHub({ pulls: [pull(1, 'Bump a from 1.9.0 to 2.0.0'), pull(2, 'Bump b from 1.0.0 to 1.0.1')], refuse: true });
  await run(gh); await run(gh);
  assert.equal(gh.comments[1].length, 1);
  assert.equal(gh.comments[2].length, 1);
  assert.ok(needsPerson({ title: 'Bump a from 7.0.0-rc14 to 8.0.0', branch: 'dependabot/npm_and_yarn/a' }));
  assert.ok(!needsPerson({ title: 'Bump actions/checkout from 6 to 7', branch: 'dependabot/github_actions/a' }));
});

test('the newest run of a check counts', () => {
  assert.equal(checksState([...runs('failure'), ...runs().map((r) => ({ ...r, id: r.id + 10 }))]), 'passed');
  assert.equal(checksState(runs().slice(1)), 'pending');
});
