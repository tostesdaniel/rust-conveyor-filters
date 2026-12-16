import "server-only";

import { countAllUsers } from "@/data/users";
import { getDisplayName } from "@/services/users";

import { DISCORD_GUILD_ID } from "@/config/constants";
import { siteConfig } from "@/config/site";
import { getRedis } from "@/lib/redis";

const DISCORD_TOKEN = process.env.DISCORD_TOKEN;
const USER_COUNT_CHANNEL_ID = process.env.DISCORD_USER_COUNT_CHANNEL_ID;
const FEEDBACK_CHANNEL_ID = process.env.DISCORD_FEEDBACK_CHANNEL_ID;
const SUBSCRIBER_ROLE_ID = "1487307098617286817";

function adminUserPageUrl(userId: string): string {
  return `${siteConfig.adminUrl}/admin/users/${encodeURIComponent(userId)}`;
}

const DISCORD_EMBED_DISPLAY_NAME_MAX = 250;

const DISCORD_MARKDOWN_CHARS = /[\\*_~`|>[\]]/g;

function escapeDiscordMarkdown(raw: string): string {
  return raw.replace(DISCORD_MARKDOWN_CHARS, "\\$&");
}

function escapeDiscordUserText(raw: string): string {
  return raw.replace(
    /(https?:\/\/[^\s<>\])]+)|([\\*_~`|>[\]])/g,
    (_match, url: string | undefined, char: string | undefined) =>
      url ? `<${url}>` : `\\${char}`,
  );
}

function safeDiscordMarkdownLinkLabel(raw: string): string {
  return escapeDiscordMarkdown(
    truncateDiscordDisplayName(
      raw.replace(/\\/g, "").replace(/\[/g, "").replace(/\]/g, ""),
    ),
  );
}

function truncateDiscordDisplayName(name: string): string {
  if (name.length <= DISCORD_EMBED_DISPLAY_NAME_MAX) {
    return name;
  }
  return `${name.slice(0, DISCORD_EMBED_DISPLAY_NAME_MAX - 1)}\u2026`;
}

function markdownProfileLink(displayName: string, profileUrl: string): string {
  const label = safeDiscordMarkdownLinkLabel(displayName);
  return `[${label}](${profileUrl})`;
}

const FEEDBACK_TYPE_LABEL = {
  bug: "Bug",
  feature: "Feature",
  general: "General",
} as const;

const FEEDBACK_DISCORD_EMBED_COLOR = 0x34_83_e0;

export type FeedbackDiscordPayload = {
  authorId: string;
  feedback: string;
  feedbackType: keyof typeof FEEDBACK_TYPE_LABEL;
  rating: "1" | "2" | "3" | "4" | "5";
};

const USER_COUNT_THROTTLE_KEY = "discord-user-count-last-update";
const USER_COUNT_THROTTLE_MS = 305_000; // 5 minutes + 5 second buffer

export async function updateUserCountChannel() {
  if (!DISCORD_TOKEN || !USER_COUNT_CHANNEL_ID) {
    console.warn("Discord credentials not configured, skipping channel update");
    return;
  }

  try {
    const redis = getRedis();
    if (redis) {
      const claimed = await redis.set(USER_COUNT_THROTTLE_KEY, Date.now(), {
        condition: "NX",
        expiration: { type: "PX", value: USER_COUNT_THROTTLE_MS },
      });
      if (!claimed) return;
    }

    const userCount = await countAllUsers();

    const response = await fetch(
      `https://discord.com/api/v10/channels/${USER_COUNT_CHANNEL_ID}`,
      {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bot ${DISCORD_TOKEN}`,
        },
        body: JSON.stringify({
          name: `🎉│Users: ${userCount}`,
        }),
      },
    );

    if (!response.ok) {
      await redis?.del(USER_COUNT_THROTTLE_KEY);
      throw new Error(`Failed to update channel: ${await response.text()}`);
    }
  } catch (error) {
    console.error("Failed to update user count:", error);
  }
}

/** Posts new website feedback to Discord */
export async function notifyFeedbackSubmission(
  payload: FeedbackDiscordPayload,
): Promise<void> {
  if (!DISCORD_TOKEN || !FEEDBACK_CHANNEL_ID) {
    return;
  }

  try {
    const displayName =
      (await getDisplayName(payload.authorId)) ?? payload.authorId;

    const typeAndRating = `**Type** ${FEEDBACK_TYPE_LABEL[payload.feedbackType]} · **Rating** ${payload.rating}/5`;
    const description = `${typeAndRating}\n\n**Message**\n${escapeDiscordUserText(
      payload.feedback,
    )}\n\n${markdownProfileLink(displayName, adminUserPageUrl(payload.authorId))}`;

    const embed = {
      color: FEEDBACK_DISCORD_EMBED_COLOR,
      title: "New feedback",
      description,
      timestamp: new Date().toISOString(),
    };

    const response = await fetch(
      `https://discord.com/api/v10/channels/${FEEDBACK_CHANNEL_ID}/messages`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bot ${DISCORD_TOKEN}`,
        },
        body: JSON.stringify({
          embeds: [embed],
        }),
      },
    );

    if (!response.ok) {
      throw new Error(
        `Discord feedback notification failed: ${await response.text()}`,
      );
    }
  } catch (error) {
    console.error("Discord feedback notification failed:", error);
  }
}

export async function addSubscriberRole(discordUserId: string) {
  if (!DISCORD_TOKEN) {
    console.warn("DISCORD_TOKEN not configured, skipping role assignment");
    return;
  }

  const response = await fetch(
    `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members/${discordUserId}/roles/${SUBSCRIBER_ROLE_ID}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bot ${DISCORD_TOKEN}`,
      },
    },
  );

  if (!response.ok && response.status !== 204) {
    throw new Error(`Failed to add subscriber role: ${await response.text()}`);
  }
}

export async function removeSubscriberRole(discordUserId: string) {
  if (!DISCORD_TOKEN) {
    console.warn("DISCORD_TOKEN not configured, skipping role removal");
    return;
  }

  const response = await fetch(
    `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members/${discordUserId}/roles/${SUBSCRIBER_ROLE_ID}`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Bot ${DISCORD_TOKEN}`,
      },
    },
  );

  if (!response.ok && response.status !== 204) {
    throw new Error(
      `Failed to remove subscriber role: ${await response.text()}`,
    );
  }
}

export async function getGuildMember(userId: string) {
  if (!DISCORD_TOKEN) {
    console.warn("DISCORD_TOKEN not configured, skipping guild member fetch");
    return null;
  }

  try {
    const response = await fetch(
      `https://discord.com/api/v10/guilds/${DISCORD_GUILD_ID}/members/${userId}`,
      {
        headers: {
          Authorization: `Bot ${DISCORD_TOKEN}`,
        },
        next: { revalidate: 86400 }, // 24 hours
      },
    );

    if (!response.ok) {
      throw new Error(`Failed to fetch guild member: ${await response.text()}`);
    }

    const member = await response.json();

    // Prefer guild-specific avatar, fallback to user avatar
    const avatarHash = member.avatar || member.user.avatar;
    const avatarUrl = avatarHash
      ? (() => {
          const baseUrl = member.avatar
            ? `https://cdn.discordapp.com/guilds/${DISCORD_GUILD_ID}/users/${member.user.id}/avatars`
            : `https://cdn.discordapp.com/avatars/${member.user.id}`;
          return `${baseUrl}/${avatarHash}.png?size=40`;
        })()
      : null;

    return {
      name: member.nick || member.user.global_name,
      avatarUrl,
    };
  } catch (error) {
    console.error("Failed to fetch guild member:", error);
    return null;
  }
}
