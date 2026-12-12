export declare const PRODUCTION_ONLY_SECRETS: readonly string[];
export declare const STAGING_REQUIRED_SECRETS: readonly string[];
export declare const PRODUCTION_REQUIRED_SECRETS: readonly string[];
export declare function stagingLiveKeys(env: Record<string, unknown>): string[];
