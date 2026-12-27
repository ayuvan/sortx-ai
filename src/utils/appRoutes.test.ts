import test from 'node:test';
import assert from 'node:assert/strict';
import { formatInvalidRouteLabel, resolveSiteView } from './appRoutes';

test('resolveSiteView resolves home and ai-lab routes and valid section anchors', () => {
  assert.equal(resolveSiteView('', ''), 'home');
  assert.equal(resolveSiteView('#', ''), 'home');
  assert.equal(resolveSiteView('#/', ''), 'home');
  assert.equal(resolveSiteView('#/home', ''), 'home');
  assert.equal(resolveSiteView('#education', ''), 'home');
  assert.equal(resolveSiteView('#ai-tech', ''), 'home');
  assert.equal(resolveSiteView('#preparation', ''), 'home');
  assert.equal(resolveSiteView('#outcomes', ''), 'home');
  assert.equal(resolveSiteView('#top', ''), 'home');

  assert.equal(resolveSiteView('#/ai-sorter', ''), 'ai-lab');
  assert.equal(resolveSiteView('#/ai-sorter?demo=1', ''), 'ai-lab');
  assert.equal(resolveSiteView('', '?autostart=1'), 'ai-lab');
  assert.equal(resolveSiteView('', '', '/ai-sorter'), 'ai-lab');
  assert.equal(resolveSiteView('#catalog', '', '/', 'ai-lab'), 'ai-lab');
  assert.equal(resolveSiteView('#impact', '', '/', 'ai-lab'), 'ai-lab');
  assert.equal(resolveSiteView('#stage-top', '', '/', 'ai-lab'), 'ai-lab');
});

test('resolveSiteView sends unknown hash paths, unknown pathnames, and explicit 404 routes to not-found', () => {
  assert.equal(resolveSiteView('#/404', ''), 'not-found');
  assert.equal(resolveSiteView('#/does-not-exist', ''), 'not-found');
  assert.equal(resolveSiteView('#/random/nested/page', ''), 'not-found');
  assert.equal(resolveSiteView('', '', '/missing-page'), 'not-found');
  assert.equal(resolveSiteView('#unknown-anchor', ''), 'not-found');
});

test('formatInvalidRouteLabel prints clean route string for display on 404 page', () => {
  assert.equal(formatInvalidRouteLabel('/', '#/does-not-exist'), '#/does-not-exist');
  assert.equal(formatInvalidRouteLabel('/bad-url', ''), '/bad-url');
  assert.equal(formatInvalidRouteLabel('/', '#weird'), '#weird');
});
