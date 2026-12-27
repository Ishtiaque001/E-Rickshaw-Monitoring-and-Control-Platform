import bcrypt from 'bcrypt';
import dataSource from './dist/database/data-source.js';

import {
  User,
  UserRole,
} from './dist/users/entities/user.entity.js';

if (
  process.env.CI_SECURITY_TEST !== 'true' ||
  !process.env.TEST_PASSWORD
) {
  throw new Error('This seed is only for CI security tests');
}

await dataSource.initialize();

try {
  const repository = dataSource.getRepository(User);

  if (await repository.count() !== 0) {
    throw new Error('Test database must be empty');
  }

  const passwordHash = await bcrypt.hash(
    process.env.TEST_PASSWORD,
    12,
  );

  await repository.save(
    repository.create({
      name: 'CI Administrator',
      email: 'ci-admin@pothchola.test',
      passwordHash,
      role: UserRole.ADMIN,
      isActive: true,
    }),
  );

  console.log('Temporary test administrator created');
} finally {
  await dataSource.destroy();
}