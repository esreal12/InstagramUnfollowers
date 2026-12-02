export interface ScanningFilter {
  readonly showVerified: boolean;
  readonly showPrivate: boolean;
  readonly showWithOutProfilePicture: boolean;
  /** Comma separated keywords matched against username and full name. */
  readonly keywords?: string;
  readonly keywordMode?: 'include' | 'exclude';
}
