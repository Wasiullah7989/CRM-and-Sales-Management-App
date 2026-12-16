import type { User } from '../generated/prisma/client.js';

export type AuthUser = Omit<User, 'passwordHash'>;

export function toAuthUser(user: User): AuthUser {
  const {
    id,
    email,
    firstName,
    lastName,
    role,
    isActive,
    createdAt,
    updatedAt,
  } = user;

  return {
    id,
    email,
    firstName,
    lastName,
    role,
    isActive,
    createdAt,
    updatedAt,
  };
}
