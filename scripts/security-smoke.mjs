import assert from 'node:assert/strict';

const BASE = 'http://localhost:4000';
const password = process.env.TEST_PASSWORD;

if (
  process.env.CI_SECURITY_TEST !== 'true' ||
  !password
) {
  throw new Error('Run only in the isolated CI environment');
}

async function api(
  method,
  path,
  expected,
  token,
  body,
  extraHeaders = {},
) {
  const headers = { ...extraHeaders };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(BASE + path, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : JSON.stringify(body),
  });

  assert.equal(
    response.status,
    expected,
    `${method} ${path}: unexpected HTTP status`,
  );

  console.log(`PASS ${method} ${path}: ${expected}`);

  return {
    data:
      response.status === 204
        ? null
        : await response.json(),
    cookie: response.headers.get('set-cookie'),
  };
}

async function login(email, role) {
  const result = await api(
    'POST',
    '/auth/login',
    200,
    undefined,
    { email, password },
  );

  assert.equal(result.data.user.role, role);
  assert.ok(result.data.access_token);
  assert.ok(result.cookie);
  assert.match(result.cookie, /HttpOnly/i);

  return {
    id: result.data.user.id,
    token: result.data.access_token,
    cookie: result.cookie.split(';')[0],
  };
}

// 1. Unauthenticated access

await api('GET', '/users', 401);
await api('GET', '/audit-logs', 401);
await api('GET', '/auth/me', 401);

// 2. Administrator login

const admin = await login(
  'ci-admin@pothchola.test',
  'ADMIN',
);

// 3. Create operator and verifier

const operatorAccount = await api(
  'POST',
  '/users',
  201,
  admin.token,
  {
    name: 'CI Operator',
    email: 'ci-operator@pothchola.test',
    password,
    role: 'OPERATOR',
  },
);

const verifierAccount = await api(
  'POST',
  '/users',
  201,
  admin.token,
  {
    name: 'CI Verifier',
    email: 'ci-verifier@pothchola.test',
    password,
    role: 'VERIFIER',
  },
);

// 4. Reject restricted account creation

for (const role of ['ADMIN', 'OWNER']) {
  await api(
    'POST',
    '/users',
    400,
    admin.token,
    {
      name: 'Restricted Account',
      email: 'restricted@pothchola.test',
      password,
      role,
    },
  );
}

// 5. Register an owner

const ownerAccount = await api(
  'POST',
  '/auth/register',
  201,
  undefined,
  {
    name: 'CI Owner',
    email: 'ci-owner@pothchola.test',
    password,
    phone: '01700000001',
    address: 'Test address',
    identityDocumentReference: 'CI-TEST-ONLY',
  },
);

// 6. Login as the remaining three roles

const operator = await login(
  'ci-operator@pothchola.test',
  'OPERATOR',
);

const verifier = await login(
  'ci-verifier@pothchola.test',
  'VERIFIER',
);

const owner = await login(
  'ci-owner@pothchola.test',
  'OWNER',
);

// 7. Role protection

for (const account of [operator, verifier, owner]) {
  await api('GET', '/users', 403, account.token);
  await api('GET', '/audit-logs', 403, account.token);

  await api(
    'PATCH',
    `/users/${operator.id}`,
    403,
    account.token,
    { name: 'Unauthorized update' },
  );

  await api('GET', '/auth/me', 200, account.token);
}

// 8. Owner profile

const profile = await api(
  'GET',
  '/auth/owner',
  200,
  owner.token,
);

assert.equal(
  profile.data.id,
  ownerAccount.data.ownerId,
);

await api(
  'GET',
  '/auth/owner',
  403,
  operator.token,
);

// 9. Check password privacy

const users = await api(
  'GET',
  '/users',
  200,
  admin.token,
);

for (const user of users.data) {
  assert.ok(!('passwordHash' in user));
  assert.ok(!('password' in user));
}

// 10. Reject role and password changes

await api(
  'PATCH',
  `/users/${operator.id}`,
  400,
  admin.token,
  { role: 'ADMIN' },
);

await api(
  'PATCH',
  `/users/${operator.id}`,
  400,
  admin.token,
  { password: 'NotAnAllowedUpdate123' },
);

// 11. Reject owner editing

await api(
  'PATCH',
  `/users/${owner.id}`,
  403,
  admin.token,
  { name: 'Unauthorized owner change' },
);

// 12. Protect administrator account

await api(
  'PATCH',
  `/users/${admin.id}/deactivate`,
  403,
  admin.token,
);

// 13. Valid staff editing

const updated = await api(
  'PATCH',
  `/users/${operator.id}`,
  200,
  admin.token,
  { name: 'Updated Operator' },
);

assert.equal(updated.data.name, 'Updated Operator');

// 14. Cookie authentication

await api(
  'GET',
  '/auth/me',
  200,
  undefined,
  undefined,
  { Cookie: admin.cookie },
);

// 15. Reject cookie changes without trusted origin

await api(
  'PATCH',
  `/users/${operator.id}`,
  403,
  undefined,
  { name: 'Untrusted change' },
  { Cookie: admin.cookie },
);

// 16. Deactivation blocks existing sessions

await api(
  'PATCH',
  `/users/${operator.id}/deactivate`,
  200,
  admin.token,
);

await api('GET', '/auth/me', 401, operator.token);

// 17. Reactivate account

const activated = await api(
  'PATCH',
  `/users/${operator.id}/activate`,
  200,
  admin.token,
);

assert.equal(activated.data.isActive, true);
await api(
  'GET',
  '/auth/me',
  401,
  operator.token,
);
// 18. Logout and token revocation

await api(
  'POST',
  '/auth/logout',
  204,
  undefined,
  undefined,
  {
    Cookie: verifier.cookie,
    Origin: 'http://localhost:3000',
  },
);

await api('GET', '/auth/me', 401, verifier.token);

// 19. Audit log verification

const logs = await api(
  'GET',
  '/audit-logs?page=1&limit=10',
  200,
  admin.token,
);

assert.ok(
  logs.data.data.some(
    (log) =>
      log.action === 'USER_UPDATED' &&
      log.targetId === operatorAccount.data.id,
  ),
);

assert.ok(
  logs.data.data.some(
    (log) =>
      log.action === 'USER_DEACTIVATED' &&
      log.targetId === operatorAccount.data.id,
  ),
);

assert.ok(
  logs.data.data.some(
    (log) =>
      log.action === 'USER_CREATED' &&
      log.targetId === verifierAccount.data.id,
  ),
);

await api(
  'GET',
  '/audit-logs?page=1&limit=101',
  400,
  admin.token,
);

// 20. Rate limiting

await api(
  'POST',
  '/auth/login',
  429,
  undefined,
  {
    email: 'ci-admin@pothchola.test',
    password,
  },
);

console.log('ALL SECURITY TESTS PASSED');