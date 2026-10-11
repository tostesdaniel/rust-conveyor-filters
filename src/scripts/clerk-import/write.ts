import type { DBAdapter } from "better-auth";

import type { UserImportPlan } from "./plan";

export type WriteResult = {
  createdUsers: number;
  skippedUsers: number;
  createdAccounts: number;
  skippedAccounts: number;
  /** Users left out because another user already holds their email or Username. */
  conflicts: { userId: string; reason: string }[];
};

export function emptyWriteResult(): WriteResult {
  return {
    createdUsers: 0,
    skippedUsers: 0,
    createdAccounts: 0,
    skippedAccounts: 0,
    conflicts: [],
  };
}

type Row = Record<string, unknown>;
type ImportAdapter = Pick<DBAdapter, "create" | "findMany">;

/** Writes only users and accounts that don't exist yet; a dry run counts without writing. */
export async function writeImport(
  adapter: ImportAdapter,
  plans: UserImportPlan[],
  { dryRun = false } = {},
): Promise<WriteResult> {
  const result = emptyWriteResult();
  if (plans.length === 0) return result;

  const users = plans.map((plan) => plan.user);
  const accounts = plans.flatMap((plan) => plan.accounts);
  const [byId, byEmail, byUsername, existingAccounts] = await Promise.all([
    findIn(
      adapter,
      "user",
      "id",
      users.map((u) => u.id),
    ),
    findIn(
      adapter,
      "user",
      "email",
      users.map((u) => u.email),
    ),
    findIn(
      adapter,
      "user",
      "username",
      users.flatMap((u) => (u.username ? [u.username] : [])),
    ),
    findIn(
      adapter,
      "account",
      "accountId",
      accounts.map((a) => a.accountId),
    ),
  ]);
  const existingUserIds = new Set(byId.map((row) => row.id));
  const accountKeys = new Set(
    existingAccounts.map((row) => `${row.providerId}:${row.accountId}`),
  );

  for (const plan of plans) {
    const { user } = plan;
    if (existingUserIds.has(user.id)) {
      result.skippedUsers++;
    } else {
      const reason = conflictOf(user, byEmail, byUsername);
      if (reason) {
        result.conflicts.push({ userId: user.id, reason });
        continue;
      }
      if (!dryRun) {
        await adapter.create({
          model: "user",
          data: user,
          forceAllowId: true,
        });
      }
      result.createdUsers++;
    }

    for (const account of plan.accounts) {
      const key = `${account.providerId}:${account.accountId}`;
      if (accountKeys.has(key)) {
        result.skippedAccounts++;
        continue;
      }
      if (!dryRun) {
        await adapter.create({
          model: "account",
          data: { ...account, createdAt: user.createdAt },
        });
      }
      accountKeys.add(key);
      result.createdAccounts++;
    }
  }
  return result;
}

function conflictOf(
  user: UserImportPlan["user"],
  byEmail: Row[],
  byUsername: Row[],
) {
  if (byEmail.some((row) => row.email === user.email && row.id !== user.id)) {
    return `email ${user.email} belongs to another user`;
  }
  if (
    user.username &&
    byUsername.some(
      (row) => row.username === user.username && row.id !== user.id,
    )
  ) {
    return `Username ${user.username} belongs to another user`;
  }
  return null;
}

async function findIn(
  adapter: ImportAdapter,
  model: "user" | "account",
  field: string,
  values: string[],
) {
  if (values.length === 0) return [];
  return adapter.findMany<Row>({
    model,
    where: [{ field, operator: "in", value: values }],
    limit: values.length * 2,
  });
}

export function addWriteResult(total: WriteResult, page: WriteResult) {
  total.createdUsers += page.createdUsers;
  total.skippedUsers += page.skippedUsers;
  total.createdAccounts += page.createdAccounts;
  total.skippedAccounts += page.skippedAccounts;
  total.conflicts.push(...page.conflicts);
}
