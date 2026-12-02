import { UserNode } from "./user";

/** Minimal user data kept in localStorage snapshots. */
export interface SnapshotUser {
  readonly id: string;
  readonly username: string;
  readonly full_name: string;
  readonly profile_pic_url: string;
  readonly is_private: boolean;
  readonly is_verified: boolean;
}

export interface FollowersSnapshot {
  readonly takenAt: number;
  readonly users: readonly SnapshotUser[];
}

export interface HistoryEvent {
  readonly type: "lost" | "gained";
  readonly detectedAt: number;
  readonly user: SnapshotUser;
}

export interface AudienceData {
  readonly followersCount: number;
  /** Follow you, you don't follow them back. */
  readonly fans: readonly UserNode[];
  /** Stopped following you since the previous snapshot. */
  readonly lost: readonly UserNode[];
  /** Started following you since the previous snapshot. */
  readonly gained: readonly UserNode[];
  /** null on the very first snapshot. */
  readonly previousSnapshotAt: number | null;
  readonly history: readonly HistoryEvent[];
}
