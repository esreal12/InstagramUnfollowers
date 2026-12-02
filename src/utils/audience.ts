import {
  DAILY_UNFOLLOW_STORAGE_KEY,
  FOLLOWERS_HISTORY_STORAGE_KEY_PREFIX,
  FOLLOWERS_SNAPSHOT_STORAGE_KEY_PREFIX,
  MAX_HISTORY_EVENTS,
} from "../constants/constants";
import { AudienceData, FollowersSnapshot, HistoryEvent, SnapshotUser } from "../model/audience";
import { UserNode } from "../model/user";
import { downloadBlob } from "./utils";

function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Could not save ${key}:`, e);
  }
}

/* ---------- Daily unfollow counter (rolling 24h window) ---------- */

const DAY_MS = 24 * 60 * 60 * 1000;

function loadUnfollowTimestamps(): number[] {
  const now = Date.now();
  const stored = readJSON<unknown>(DAILY_UNFOLLOW_STORAGE_KEY, []);
  return Array.isArray(stored) ? stored.filter((t): t is number => typeof t === "number" && now - t < DAY_MS) : [];
}

export function getUnfollowsInLast24h(): number {
  return loadUnfollowTimestamps().length;
}

export function registerUnfollow(): void {
  const timestamps = loadUnfollowTimestamps();
  timestamps.push(Date.now());
  writeJSON(DAILY_UNFOLLOW_STORAGE_KEY, timestamps);
}

/* ---------- Followers snapshots & history (per account) ---------- */

export function toSnapshotUser(user: UserNode | SnapshotUser): SnapshotUser {
  return {
    id: user.id,
    username: user.username,
    full_name: user.full_name ?? "",
    profile_pic_url: user.profile_pic_url,
    is_private: user.is_private,
    is_verified: user.is_verified,
  };
}

export function loadFollowersSnapshot(accountId: string): FollowersSnapshot | null {
  const snapshot = readJSON<FollowersSnapshot | null>(FOLLOWERS_SNAPSHOT_STORAGE_KEY_PREFIX + accountId, null);
  return snapshot !== null && Array.isArray(snapshot.users) ? snapshot : null;
}

export function saveFollowersSnapshot(accountId: string, followers: readonly UserNode[]): void {
  const snapshot: FollowersSnapshot = { takenAt: Date.now(), users: followers.map(toSnapshotUser) };
  writeJSON(FOLLOWERS_SNAPSHOT_STORAGE_KEY_PREFIX + accountId, snapshot);
}

export function loadHistory(accountId: string): readonly HistoryEvent[] {
  const history = readJSON<unknown>(FOLLOWERS_HISTORY_STORAGE_KEY_PREFIX + accountId, []);
  return Array.isArray(history) ? (history as HistoryEvent[]) : [];
}

export function saveHistory(accountId: string, history: readonly HistoryEvent[]): void {
  writeJSON(FOLLOWERS_HISTORY_STORAGE_KEY_PREFIX + accountId, history.slice(0, MAX_HISTORY_EVENTS));
}

function snapshotToUserNode(user: SnapshotUser, youFollow: boolean, followsYou: boolean): UserNode {
  return { ...user, followed_by_viewer: youFollow, follows_viewer: followsYou, requested_by_viewer: false };
}

/**
 * Builds the audience view from a complete scan.
 * `followers`: everyone who follows you. `isFollowedByViewer`: whether you follow a given account.
 */
export function computeAudience(
  followers: readonly UserNode[],
  isFollowedByViewer: (user: SnapshotUser) => boolean,
  previous: FollowersSnapshot | null,
  previousHistory: readonly HistoryEvent[],
): AudienceData {
  const followerIds = new Set(followers.map(u => u.id));
  const fans = followers
    .filter(u => !isFollowedByViewer(u))
    .map(u => ({ ...u, follows_viewer: true, followed_by_viewer: false }));

  if (previous === null) {
    return { followersCount: followers.length, fans, lost: [], gained: [], previousSnapshotAt: null, history: previousHistory };
  }

  const previousIds = new Set(previous.users.map(u => u.id));
  const lost = previous.users
    .filter(u => !followerIds.has(u.id))
    .map(u => snapshotToUserNode(u, isFollowedByViewer(u), false));
  const gained = followers
    .filter(u => !previousIds.has(u.id))
    .map(u => ({ ...u, follows_viewer: true, followed_by_viewer: isFollowedByViewer(u) }));

  const now = Date.now();
  const newEvents: HistoryEvent[] = [];
  lost.forEach(u => newEvents.push({ type: "lost", detectedAt: now, user: toSnapshotUser(u) }));
  gained.forEach(u => newEvents.push({ type: "gained", detectedAt: now, user: toSnapshotUser(u) }));

  return {
    followersCount: followers.length,
    fans,
    lost,
    gained,
    previousSnapshotAt: previous.takenAt,
    history: [...newEvents, ...previousHistory].slice(0, MAX_HISTORY_EVENTS),
  };
}

/* ---------- Keyword filter ---------- */

export function parseKeywords(keywords: string | undefined): string[] {
  return (keywords ?? "")
    .split(",")
    .map(k => k.trim().toLowerCase())
    .filter(k => k !== "");
}

export function matchesAnyKeyword(user: UserNode, keywords: readonly string[]): boolean {
  const haystack = `${user.username} ${user.full_name ?? ""}`.toLowerCase();
  return keywords.some(k => haystack.includes(k));
}

/* ---------- CSV export of the history ---------- */

function csvCell(value: unknown): string {
  const text = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportHistoryToCSV(history: readonly HistoryEvent[]): void {
  const headers = ["detected_at", "event", "username", "full_name", "profile_url", "id"];
  const rows = history.map(e => [
    new Date(e.detectedAt).toISOString(),
    e.type === "lost" ? "unfollowed_you" : "followed_you",
    e.user.username,
    e.user.full_name,
    `https://www.instagram.com/${e.user.username}/`,
    e.user.id,
  ].map(csvCell).join(","));
  const csv = "﻿" + headers.join(",") + "\r\n" + rows.join("\r\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), `instagram_followers_history_${new Date().toISOString().split("T")[0]}.csv`);
}
