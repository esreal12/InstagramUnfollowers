import { UserNode } from "./user";
import { ScanningTab } from "./scanning-tab";
import { ScanningFilter } from "./scanning-filter";
import { UnfollowLogEntry } from "./unfollow-log-entry";
import { UnfollowFilter } from "./unfollow-filter";
import { CancelRequest } from "./cancel-request";
import { AudienceData } from "./audience";

type ScanningState = {
  readonly status: 'scanning';
  readonly page: number;
  readonly currentTab: ScanningTab;
  readonly searchTerm: string;
  readonly percentage: number;
  readonly results: readonly UserNode[];
  readonly whitelistedResults: readonly UserNode[];
  readonly selectedResults: readonly UserNode[];
  readonly filter: ScanningFilter;
  readonly scanIncomplete?: boolean;
  readonly isScanningActive?: boolean;
  readonly totalScanned?: number;
  /** Fans / unfollowed you / new followers, available after a complete scan. */
  readonly audience?: AudienceData;
};

type UnfollowingState = {
  readonly status: 'unfollowing';
  readonly searchTerm: string;
  readonly percentage: number;
  readonly selectedResults: readonly UserNode[];
  readonly unfollowLog: readonly UnfollowLogEntry[];
  readonly filter: UnfollowFilter;
  // Why the queue stopped early (action block / cooldown, or no csrftoken), so
  // the UI does not keep claiming a run is in progress.
  readonly aborted?: 'blocked' | 'sessionMissing' | 'dailyLimit';
};

// Pending Requests feature: holds the parsed pending requests being managed.
type CancellingState = {
  readonly status: 'cancelling';
  readonly requests: readonly CancelRequest[];
};

//TODO THIS TYPE OF MULTIPLE STATE NEEDS TO BE SEPARETED IN DIFFERENT FILES ASAP (Global state,unfollowing state, scanning state etc...)
export type State = { readonly status: 'initial' } | ScanningState | UnfollowingState | CancellingState;
