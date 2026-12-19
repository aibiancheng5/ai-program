import type { Actor, CheckArgs, CheckConfig, FilesArgs, PluginConfig, TaskArgs } from './contracts.js';
export declare class ProjectError extends Error {
    code: string;
    constructor(code: string, message: string);
}
export declare class ProjectEngine {
    private config;
    readonly root: string;
    readonly checks: CheckConfig[];
    private directory;
    private stateFile;
    private queue;
    constructor(config: PluginConfig);
    private serial;
    private save;
    private safeFile;
    fingerprint(): Promise<{
        version: string;
        files: Record<string, string>;
    }>;
    private assertAttempt;
    private currentTask;
    private requireSettled;
    private verifyArtifacts;
    private privateFolder;
    task(actor: Actor, args: TaskArgs, signal?: AbortSignal): Promise<unknown>;
    files(actor: Actor, args: FilesArgs, signal?: AbortSignal): Promise<unknown>;
    check(actor: Actor, args: CheckArgs, signal?: AbortSignal): Promise<unknown>;
    acknowledgeUnknown(operationId: string, expectedVersion: string, reason: string): Promise<unknown>;
}
