export type MessagePermission = "everyone" | "followers" | "nobody";

export interface UserSettings {
  allowMessages: MessagePermission;
  notifyLikes: boolean;
  notifyComments: boolean;
  notifyFollows: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  allowMessages: "everyone",
  notifyLikes: true,
  notifyComments: true,
  notifyFollows: true,
};

export function normalizeSettings(raw: unknown): UserSettings {
  const value = (raw ?? {}) as Partial<UserSettings>;
  return {
    allowMessages:
      value.allowMessages === "followers" || value.allowMessages === "nobody"
        ? value.allowMessages
        : "everyone",
    notifyLikes: value.notifyLikes !== false,
    notifyComments: value.notifyComments !== false,
    notifyFollows: value.notifyFollows !== false,
  };
}
