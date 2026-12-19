import type { Context } from '@deepseek-ai/cordis';
import z from '@deepseek-ai/schemastery';
import { type PluginConfig, type Role } from './contracts.js';
export declare const name = "miniapp-project";
export declare const inject: string[];
export declare const Config: z<Schemastery.ObjectS<NoInfer<{
    workspaceRoot: z<string, string, "defined">;
    role: z<"coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "defined">;
    writePaths: z<string[], string[], "defined">;
    checks: z<({
        id?: string | null | undefined;
        kind?: "command" | "manual" | null | undefined;
        command?: string[] | null | undefined;
        timeoutMs?: number | null | undefined;
        required?: boolean | null | undefined;
    } & import("@deepseek-ai/cosmokit").Dict)[], Schemastery.ObjectT<NoInfer<{
        id: z<string, string, "defined">;
        kind: z<"command" | "manual", "command" | "manual", "defined">;
        command: z<string[], string[], "plain">;
        timeoutMs: z<number, number, "plain">;
        required: z<boolean, boolean, "defined">;
    }>>[], "defined">;
    maxFiles: z<number, number, "defined">;
    maxFileBytes: z<number, number, "defined">;
}>>, Schemastery.ObjectT<NoInfer<{
    workspaceRoot: z<string, string, "defined">;
    role: z<"coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "defined">;
    writePaths: z<string[], string[], "defined">;
    checks: z<({
        id?: string | null | undefined;
        kind?: "command" | "manual" | null | undefined;
        command?: string[] | null | undefined;
        timeoutMs?: number | null | undefined;
        required?: boolean | null | undefined;
    } & import("@deepseek-ai/cosmokit").Dict)[], Schemastery.ObjectT<NoInfer<{
        id: z<string, string, "defined">;
        kind: z<"command" | "manual", "command" | "manual", "defined">;
        command: z<string[], string[], "plain">;
        timeoutMs: z<number, number, "plain">;
        required: z<boolean, boolean, "defined">;
    }>>[], "defined">;
    maxFiles: z<number, number, "defined">;
    maxFileBytes: z<number, number, "defined">;
}>>, "plain">;
export type Config = PluginConfig;
/** This is a runtime deny guard, including tools inherited from the host profile. */
export declare function authorizeTool(role: Role, toolName: string, args: unknown): void;
export declare function apply(ctx: Context, config: PluginConfig): void;
export { ProjectEngine, ProjectError } from './engine.js';
export * from './contracts.js';
declare const _default: {
    name: string;
    inject: string[];
    Config: z<Schemastery.ObjectS<NoInfer<{
        workspaceRoot: z<string, string, "defined">;
        role: z<"coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "defined">;
        writePaths: z<string[], string[], "defined">;
        checks: z<({
            id?: string | null | undefined;
            kind?: "command" | "manual" | null | undefined;
            command?: string[] | null | undefined;
            timeoutMs?: number | null | undefined;
            required?: boolean | null | undefined;
        } & import("@deepseek-ai/cosmokit").Dict)[], Schemastery.ObjectT<NoInfer<{
            id: z<string, string, "defined">;
            kind: z<"command" | "manual", "command" | "manual", "defined">;
            command: z<string[], string[], "plain">;
            timeoutMs: z<number, number, "plain">;
            required: z<boolean, boolean, "defined">;
        }>>[], "defined">;
        maxFiles: z<number, number, "defined">;
        maxFileBytes: z<number, number, "defined">;
    }>>, Schemastery.ObjectT<NoInfer<{
        workspaceRoot: z<string, string, "defined">;
        role: z<"coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "coordinator" | "requirements_architecture" | "ui_design" | "frontend" | "backend" | "verification" | "integration_delivery", "defined">;
        writePaths: z<string[], string[], "defined">;
        checks: z<({
            id?: string | null | undefined;
            kind?: "command" | "manual" | null | undefined;
            command?: string[] | null | undefined;
            timeoutMs?: number | null | undefined;
            required?: boolean | null | undefined;
        } & import("@deepseek-ai/cosmokit").Dict)[], Schemastery.ObjectT<NoInfer<{
            id: z<string, string, "defined">;
            kind: z<"command" | "manual", "command" | "manual", "defined">;
            command: z<string[], string[], "plain">;
            timeoutMs: z<number, number, "plain">;
            required: z<boolean, boolean, "defined">;
        }>>[], "defined">;
        maxFiles: z<number, number, "defined">;
        maxFileBytes: z<number, number, "defined">;
    }>>, "plain">;
    apply: typeof apply;
};
export default _default;
