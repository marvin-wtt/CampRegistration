import type { Prisma, User } from '#generated/prisma/client.js';
import httpStatus from 'http-status';
import ApiError from '#core/router/ApiError';
import { encryptPassword } from '#core/encryption';
import type {
  AccountDeletionBlocker,
  UserUpdateData,
} from '@camp-registration/common/entities';
import { BaseService } from '#core/base/BaseService';
import { EventService } from '#app/event/event.service';
import { inject, injectable } from 'inversify';
import type { ProfileUser } from '#app/profile/profile.types';
import { AuditService } from '#app/audit/audit.service';
import { AccountLifecycle } from '#app/user/account.lifecycle';

// A function: the active grants depend on the current time.
const profileAccessInclude = () =>
  ({
    eventRoles: true,
    newsletterManagers: true,
    twoFactor: { select: { confirmedAt: true } },
    organizationMembers: {
      include: {
        organization: {
          select: {
            id: true,
            verificationStatus: true,
            // Needed to project organization-derived event and newsletter access
            // into `eventAccess`/`newsletterAccess`, so the client gates UI
            // exactly as the server gates requests.
            events: { select: { id: true } },
            newsletters: { select: { id: true } },
          },
        },
      },
    },
    adminAccessGrants: {
      where: { endedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { expiresAt: 'asc' },
    },
  }) satisfies Prisma.UserInclude;

const profileAccessOmit = { password: true } satisfies Prisma.UserOmit;

@injectable()
export class UserService extends BaseService {
  constructor(
    @inject(EventService) private readonly eventService: EventService,
    @inject(AuditService) private readonly audit: AuditService,
    @inject(AccountLifecycle)
    private readonly accountLifecycle: AccountLifecycle,
  ) {
    super();
  }

  async createUser(
    data: Pick<
      Prisma.UserCreateInput,
      'email' | 'name' | 'password' | 'role' | 'locale' | 'locked'
    >,
  ) {
    if (await this.getUserByEmail(data.email)) {
      throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
    }

    return this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        password: await encryptPassword(data.password),
        role: data.role,
        locale: data.locale,
      },
      include: { twoFactor: { select: { confirmedAt: true } } },
    });
  }

  private userWhere(
    filter: {
      search?: string;
      name?: string;
      email?: string;
      role?: Prisma.UserWhereInput['role'];
      status?: 'active' | 'locked' | 'unverified';
    } = {},
  ): Prisma.UserWhereInput {
    const status: Prisma.UserWhereInput =
      filter.status === 'locked'
        ? { locked: true }
        : filter.status === 'unverified'
          ? { emailVerified: false }
          : filter.status === 'active'
            ? { locked: false, emailVerified: true }
            : {};

    return {
      ...(filter.search
        ? {
            OR: [
              { name: { contains: filter.search, mode: 'insensitive' } },
              { email: { contains: filter.search, mode: 'insensitive' } },
            ],
          }
        : {}),
      name: filter.name
        ? { contains: filter.name, mode: 'insensitive' }
        : undefined,
      email: filter.email
        ? { contains: filter.email, mode: 'insensitive' }
        : undefined,
      role: filter.role,
      ...status,
    };
  }

  async queryUsers(
    filter: {
      search?: string;
      name?: string;
      email?: string;
      role?: Prisma.UserWhereInput['role'];
      status?: 'active' | 'locked' | 'unverified';
    } = {},
    options: {
      limit?: number;
      cursor?: string;
      sortBy?: string;
      sortType?: 'asc' | 'desc';
    } = {},
  ) {
    const limit = options.limit ?? 25;
    const sortBy = options.sortBy ?? 'lastSeen';
    const sortType = options.sortType ?? 'desc';

    const where = this.userWhere(filter);

    const items = await this.prisma.user.findMany({
      where,
      take: limit + 1,
      ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
      // Never-set values sort as the smallest, as they did on MySQL.
      orderBy: [
        sortBy === 'lastSeen'
          ? {
              lastSeen: {
                sort: sortType,
                nulls: sortType === 'desc' ? 'last' : 'first',
              },
            }
          : { [sortBy]: sortType },
        { id: sortType },
      ],
      select: {
        id: true,
        name: true,
        email: true,
        locale: true,
        emailVerified: true,
        twoFactor: { select: { confirmedAt: true } },
        role: true,
        locked: true,
        lastSeen: true,
        createdAt: true,
      },
    });

    const hasMore = items.length > limit;
    const users = hasMore ? items.slice(0, limit) : items;
    const nextCursor = hasMore ? (users[users.length - 1]?.id ?? null) : null;
    const total = options.cursor
      ? undefined
      : await this.prisma.user.count({ where });

    return { users, nextCursor, limit, total };
  }

  async getOverviewCounts() {
    const [total, unverified] = await this.prisma.$transaction([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { emailVerified: false } }),
    ]);

    return { total, unverified };
  }

  async getProfileUserById(id: string): Promise<ProfileUser> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
      omit: profileAccessOmit,
      include: profileAccessInclude(),
    });
  }

  /** System administrators, for notifications that need a human moderator. */
  async getAdministrators() {
    return this.prisma.user.findMany({
      where: { role: 'ADMIN', locked: false },
      select: { name: true, email: true, locale: true },
    });
  }

  async getUserById(id: string) {
    return this.prisma.user.findUnique({
      where: { id },
      include: { twoFactor: { select: { confirmedAt: true } } },
    });
  }

  async getUserByIdOrFail(id: string): Promise<User> {
    return this.prisma.user.findUniqueOrThrow({
      where: { id },
    });
  }

  async updateUserLastSeenById(userId: string) {
    return this.prisma.user.update({
      where: { id: userId },
      data: {
        lastSeen: new Date(),
      },
    });
  }

  async updateUserLastSeenByIdWithEvents(userId: string) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        lastSeen: new Date(),
      },
      omit: profileAccessOmit,
      include: profileAccessInclude(),
    });

    const events = await this.eventService.getEventsByUserId(userId);

    return {
      ...user,
      events,
    };
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({
      where: { email },
    });
  }

  async updateUserById(userId: string, data: UserUpdateData) {
    // Verify email not taken yet
    if (data.email !== undefined) {
      const user = await this.getUserByEmail(data.email);

      if (user && user.id !== userId) {
        throw new ApiError(httpStatus.BAD_REQUEST, 'Email already taken');
      }
    }

    const password = data.password
      ? await encryptPassword(data.password)
      : undefined;

    return this.transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          name: data.name,
          email: data.email,
          emailVerified: data.emailVerified,
          password,
          role: data.role,
          locale: data.locale,
          locked: data.locked,
        },
        include: { twoFactor: { select: { confirmedAt: true } } },
      });

      // A verified address may now match pending invitations.
      if (user.emailVerified && (data.emailVerified || data.email)) {
        await this.accountLifecycle.emailVerified(user);
      }

      return user;
    });
  }

  async deleteUserById(userId: string) {
    await this.transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: userId } });
      const blockers = await this.getDeletionBlockers(userId);
      if (blockers.length > 0) {
        throw new ApiError(
          httpStatus.CONFLICT,
          'The account is the only director, owner or administrator of an event, newsletter or organization. Hand it over or delete it first.',
        );
      }

      await this.accountLifecycle.deleting(user);
      await this.audit.rememberDeletedUser(user);

      await tx.user.delete({ where: { id: userId } });
    });
  }

  async getDeletionBlockers(userId: string): Promise<AccountDeletionBlocker[]> {
    return this.accountLifecycle.deletionBlockers(userId);
  }

  async resetTwoFactorById(userId: string) {
    // Recovery codes are removed by the cascade
    await this.prisma.userTwoFactor.deleteMany({ where: { userId } });

    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { twoFactor: { select: { confirmedAt: true } } },
    });
  }
}
