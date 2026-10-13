import { notFound } from "next/navigation";
import { requireAdmin } from "@/auth/admin";
import { api } from "@/trpc/server";
import { TRPCError } from "@trpc/server";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { UserAvatar } from "../../user-avatar";
import {
  BanControls,
  DeleteUserButton,
  FlagsForm,
  LinkSteamForm,
  RevokeSessionsButton,
} from "./user-actions";

function formatDate(date: Date | null) {
  return date ? `${date.toISOString().slice(0, 16).replace("T", " ")} UTC` : "";
}

function formatValues(values: Record<string, unknown>) {
  return Object.entries(values)
    .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
    .join(", ");
}

async function loadUser(userId: string) {
  try {
    return await api.admin.getUser({ userId });
  } catch (error) {
    if (error instanceof TRPCError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
}

export default async function AdminUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const detail = await loadUser(decodeURIComponent(id));
  const { user, subscription } = detail;

  return (
    <div className='flex flex-col gap-6'>
      <section className='flex items-center gap-4'>
        <UserAvatar name={user.name} image={user.image} size='lg' />
        <div className='flex min-w-0 flex-col'>
          <h1 className='truncate text-xl font-semibold'>{user.name}</h1>
          <p className='text-muted-foreground'>
            @{user.username ?? "no-username"}
          </p>
        </div>
        {user.banned && <Badge variant='destructive'>Banned</Badge>}
      </section>

      <dl className='grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1 text-sm'>
        <dt className='text-muted-foreground'>User ID</dt>
        <dd className='font-mono break-all'>{user.id}</dd>
        <dt className='text-muted-foreground'>Email</dt>
        <dd className='break-all'>
          {user.email} {user.emailVerified ? "(verified)" : "(unverified)"}
        </dd>
        <dt className='text-muted-foreground'>SteamID</dt>
        <dd className='font-mono'>{user.steamId ?? "None"}</dd>
        <dt className='text-muted-foreground'>Joined</dt>
        <dd>{formatDate(user.createdAt)}</dd>
        <dt className='text-muted-foreground'>Filters</dt>
        <dd>{detail.filterCount}</dd>
      </dl>

      <div className='grid gap-6 md:grid-cols-2'>
        <Card>
          <CardHeader>
            <CardTitle>Entitlements</CardTitle>
          </CardHeader>
          <CardContent className='flex flex-col gap-4'>
            <FlagsForm
              userId={user.id}
              verifiedType={user.verifiedType}
              flags={{
                isAdFree: user.isAdFree,
                isLegacyDonator: user.isLegacyDonator,
                isDonator: user.isDonator,
              }}
            />
            <p className='text-sm text-muted-foreground'>
              Subscriber: {user.isSubscriber ? "yes" : "no"} · Server booster:{" "}
              {user.isServerBooster ? "yes" : "no"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>PayNow subscription</CardTitle>
          </CardHeader>
          <CardContent className='text-sm'>
            {subscription ? (
              <dl className='grid grid-cols-[max-content_1fr] gap-x-6 gap-y-1'>
                <dt className='text-muted-foreground'>Status</dt>
                <dd>
                  {subscription.status}
                  {subscription.benefitsRevoked && " (benefits revoked)"}
                </dd>
                <dt className='text-muted-foreground'>Interval</dt>
                <dd>{subscription.interval}</dd>
                <dt className='text-muted-foreground'>Period ends</dt>
                <dd>{formatDate(subscription.currentPeriodEnd)}</dd>
                <dt className='text-muted-foreground'>Subscription</dt>
                <dd className='font-mono break-all'>
                  {subscription.paynowSubscriptionId}
                </dd>
                <dt className='text-muted-foreground'>Customer</dt>
                <dd className='font-mono break-all'>
                  {detail.paynowCustomerId ?? subscription.paynowCustomerId}
                </dd>
              </dl>
            ) : (
              <p className='text-muted-foreground'>No subscription.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Linked accounts</CardTitle>
          </CardHeader>
          <CardContent className='flex flex-col gap-4 text-sm'>
            {detail.accounts.length === 0 ? (
              <p className='text-muted-foreground'>None.</p>
            ) : (
              <ul className='flex flex-col gap-1'>
                {detail.accounts.map((linked) => (
                  <li key={`${linked.providerId}:${linked.accountId}`}>
                    <span className='font-medium capitalize'>
                      {linked.providerId}
                    </span>{" "}
                    <span className='font-mono'>{linked.accountId}</span>
                  </li>
                ))}
              </ul>
            )}
            <LinkSteamForm userId={user.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ban</CardTitle>
          </CardHeader>
          <CardContent className='flex flex-col gap-3 text-sm'>
            {user.banned && (
              <p>
                Reason: {user.banReason ?? "none given"}
                <br />
                Expires: {formatDate(user.banExpires) || "never"}
              </p>
            )}
            <BanControls userId={user.id} banned={user.banned ?? false} />
          </CardContent>
        </Card>
      </div>

      <Card className='border-destructive/40'>
        <CardHeader>
          <CardTitle>Delete user</CardTitle>
          <CardAction>
            <DeleteUserButton
              userId={user.id}
              username={user.username ?? user.id}
            />
          </CardAction>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Active sessions ({detail.sessions.length})</CardTitle>
          <CardAction>
            <RevokeSessionsButton
              userId={user.id}
              disabled={detail.sessions.length === 0}
            />
          </CardAction>
        </CardHeader>
        <CardContent className='text-sm'>
          {detail.sessions.length === 0 ? (
            <p className='text-muted-foreground'>None.</p>
          ) : (
            <ul className='flex flex-col gap-2'>
              {detail.sessions.map((active) => (
                <li key={active.id}>
                  Started {formatDate(active.createdAt)}, expires{" "}
                  {formatDate(active.expiresAt)}
                  <span className='block truncate text-muted-foreground'>
                    {active.ipAddress ?? "unknown IP"} ·{" "}
                    {active.userAgent ?? "unknown browser"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Audit history</CardTitle>
        </CardHeader>
        <CardContent className='text-sm'>
          {detail.audit.length === 0 ? (
            <p className='text-muted-foreground'>No admin changes yet.</p>
          ) : (
            <ul className='flex flex-col gap-3'>
              {detail.audit.map((entry) => (
                <li key={entry.id}>
                  <span className='font-medium'>{entry.action}</span> by{" "}
                  {entry.adminName ?? entry.adminUserId},{" "}
                  {formatDate(entry.createdAt)}
                  <span className='block font-mono break-all text-muted-foreground'>
                    before {formatValues(entry.before)}
                  </span>
                  <span className='block font-mono break-all text-muted-foreground'>
                    after {formatValues(entry.after)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
