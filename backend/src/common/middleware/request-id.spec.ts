import test from 'node:test';
import assert from 'node:assert/strict';
import { validate as isUuid } from 'uuid';
import { RequestContext } from '../context/request-context';
import { resolveRequestId } from './request-id.middleware';

test('resolveRequestId preserves valid incoming request IDs and rejects unsafe headers', () => {
  const validId = 'req-trace-abc_123:456';
  assert.equal(resolveRequestId(validId), validId);
  assert.equal(resolveRequestId(['first-id', 'second-id']), 'first-id');

  const generatedFromInvalid = resolveRequestId('invalid header with spaces <script>');
  assert.equal(isUuid(generatedFromInvalid), true);

  const generatedFromEmpty = resolveRequestId(undefined);
  assert.equal(isUuid(generatedFromEmpty), true);
});

test('RequestContext isolates requestId and user metadata across concurrent async scopes', async () => {
  const results = await Promise.all([
    new Promise<string | undefined>((resolve) => {
      RequestContext.run({ requestId: 'req-1', userId: 'user-a' }, () => {
        setTimeout(() => {
          RequestContext.setIdentity({ userId: 'user-a', organizationId: 'org-1' });
          resolve(`${RequestContext.getRequestId()}:${RequestContext.get()?.organizationId}`);
        }, 15);
      });
    }),
    new Promise<string | undefined>((resolve) => {
      RequestContext.run({ requestId: 'req-2', userId: 'user-b' }, () => {
        setTimeout(() => {
          RequestContext.setIdentity({ userId: 'user-b', organizationId: 'org-2' });
          resolve(`${RequestContext.getRequestId()}:${RequestContext.get()?.organizationId}`);
        }, 5);
      });
    }),
  ]);

  assert.deepEqual(results, ['req-1:org-1', 'req-2:org-2']);
});
