import test from 'node:test';
import assert from 'node:assert/strict';
import { canManageOrgRole, hasOrgRole, hasSystemRole } from './rbac.util';

test('hasSystemRole enforces user < admin < super_admin hierarchy', () => {
  assert.equal(hasSystemRole('user', ['admin']), false);
  assert.equal(hasSystemRole('admin', ['admin']), true);
  assert.equal(hasSystemRole('admin', ['super_admin']), false);
  assert.equal(hasSystemRole('super_admin', ['admin']), true);
  assert.equal(hasSystemRole('super_admin', ['super_admin']), true);
});

test('hasOrgRole enforces viewer < editor < admin < owner hierarchy', () => {
  assert.equal(hasOrgRole('viewer', ['viewer']), true);
  assert.equal(hasOrgRole('viewer', ['editor']), false);
  assert.equal(hasOrgRole('editor', ['viewer']), true);
  assert.equal(hasOrgRole('editor', ['editor']), true);
  assert.equal(hasOrgRole('editor', ['admin']), false);
  assert.equal(hasOrgRole('admin', ['editor']), true);
  assert.equal(hasOrgRole('owner', ['admin']), true);
});

test('canManageOrgRole restricts owner transfers to owners only', () => {
  assert.equal(canManageOrgRole('owner', 'owner'), true);
  assert.equal(canManageOrgRole('owner', 'admin'), true);
  assert.equal(canManageOrgRole('admin', 'editor'), true);
  assert.equal(canManageOrgRole('admin', 'admin'), true);
  assert.equal(canManageOrgRole('admin', 'owner'), false);
  assert.equal(canManageOrgRole('editor', 'viewer'), false);
});
