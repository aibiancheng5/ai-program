export declare const ROLES: readonly ["coordinator", "requirements_architecture", "ui_design", "frontend", "backend", "verification", "integration_delivery"];
export type Role = typeof ROLES[number];
export type Status = 'pending' | 'running' | 'submitted' | 'accepted' | 'blocked';
export type CheckStatus = 'pass' | 'fail' | 'manual_pending' | 'unknown';
export interface CheckConfig {
    id: string;
    kind: 'command' | 'manual';
    command?: string[];
    timeoutMs?: number;
    required: boolean;
}
export interface PluginConfig {
    workspaceRoot: string;
    role: Role;
    writePaths?: string[];
    checks?: CheckConfig[];
    maxFiles?: number;
    maxFileBytes?: number;
}
export interface Actor {
    role: Role;
    sessionId: string;
    writePaths: string[];
}
export interface Artifact {
    id: string;
    taskId: string;
    attempt: number;
    path: string;
    sha256: string;
    size: number;
    createdAt: string;
}
export interface Task {
    id: string;
    role: Exclude<Role, 'coordinator'>;
    goal: string;
    status: Status;
    attempt: number;
    ownerSessionId: string | null;
    createdAt: string;
    baseVersion: string | null;
    baseFiles: Record<string, string>;
    summary: string;
    artifactIds: string[];
    submittedVersion: string | null;
    changedPaths: string[];
    history: {
        attempt: number;
        status: Status;
        ownerSessionId: string | null;
        summary: string;
        artifactIds: string[];
        submittedVersion: string | null;
        endedAt: string;
    }[];
}
export interface CheckRecord {
    id: string;
    runId: string;
    version: string;
    status: CheckStatus;
    startedAt: string;
    finishedAt: string;
    configHash: string;
    logTail?: string;
    logTruncated?: boolean;
    exitCode: number | null;
    logPath: string | null;
    reason: string;
    taskId: string | null;
}
export interface UnknownOperation {
    id: string;
    taskId: string | null;
    reason: string;
    beforeVersion: string;
    afterVersion: string | null;
    createdAt: string;
    resolvedAt?: string;
    resolution?: string;
}
export interface State {
    schemaVersion: 1;
    revision: number;
    workspaceRoot: string;
    tasks: Record<string, Task>;
    artifacts: Record<string, Artifact>;
    checks: Record<string, CheckRecord>;
    unknownOperations: UnknownOperation[];
    activeCheck: {
        id: string;
        taskId: string | null;
        startedAt: string;
        hostPid: number;
    } | null;
    completed: {
        at: string;
        version: string;
    } | null;
}
export interface TaskArgs {
    action: 'status' | 'create' | 'claim' | 'submit' | 'accept' | 'block' | 'retry' | 'complete';
    taskId?: string;
    attempt?: number;
    role?: string;
    goal?: string;
    artifactIds?: string[];
    summary?: string;
}
export interface FilesArgs {
    action: 'list' | 'read' | 'write' | 'artifact' | 'diff';
    taskId?: string;
    attempt?: number;
    path?: string;
    content?: string;
    oldText?: string;
    newText?: string;
    artifactId?: string;
    offset?: number;
    limit?: number;
}
export interface CheckArgs {
    taskId?: string;
    attempt?: number;
    checkIds?: string[];
}
