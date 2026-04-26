/**
 * Minimal local type stub for the OpenClaw plugin SDK.
 *
 * The real `openclaw` package will be installed alongside the plugin at
 * runtime; until we depend on it as a real devDependency these stubs let
 * the plugin compile in isolation. Replace this file with the official
 * SDK types when wiring up against a real OpenClaw install.
 */

declare module 'openclaw/plugin-sdk/plugin-entry' {
  export interface PluginLogger {
    debug(msg: string, ...rest: unknown[]): void
    info(msg: string, ...rest: unknown[]): void
    warn(msg: string, ...rest: unknown[]): void
    error(msg: string, ...rest: unknown[]): void
  }

  export interface PluginRuntime {
    [key: string]: unknown
  }

  export interface ServiceRegistration {
    id: string
    start: () => Promise<void> | void
    stop?: () => Promise<void> | void
  }

  export interface ProviderDescriptor {
    id: string
    name?: string
    api: 'openai-completions' | string
    baseUrl: string
    apiKey?: string
    models?: ProviderModel[]
    /**
     * Approximate type — see provider.ts. The real OpenClaw signature
     * passes a context that carries both the inference `params` and the
     * `inner` call to forward to. We type this loosely so the wrapper
     * can be a generator OR a function returning a generator without
     * fighting the stub.
     */
    wrapStreamFn?: (...args: unknown[]) => unknown
  }

  export interface ProviderModel {
    id: string
    contextLength?: number
    streaming?: boolean
    [key: string]: unknown
  }

  export interface ProviderStreamContext {
    [key: string]: unknown
  }

  export interface ProviderStreamParams {
    model: string
    messages: Array<{ role: string; content: string }>
    [key: string]: unknown
  }

  /** Subset of the {@link https://docs.openclaw.ai/plugins/hooks PluginHook} event payloads we use. */
  export interface PluginHookLlmOutputEvent {
    runId: string
    sessionId: string
    provider: string
    model: string
    assistantTexts: string[]
    lastAssistant?: unknown
    usage?: {
      input?: number
      output?: number
      cacheRead?: number
      cacheWrite?: number
      total?: number
    }
  }

  export interface PluginHookAgentContext {
    runId?: string
    agentId?: string
    sessionKey?: string
    sessionId?: string
    workspaceDir?: string
    modelProviderId?: string
    modelId?: string
    messageProvider?: string
    trigger?: string
    channelId?: string
  }

  export interface OpenClawPluginApi {
    id: string
    name: string
    version?: string
    pluginConfig: Record<string, unknown>
    runtime: PluginRuntime
    logger: PluginLogger
    resolvePath(input: string): string
    registerProvider(descriptor: ProviderDescriptor): void
    registerService(service: ServiceRegistration): void
    /** Typed lifecycle hook. We only use `llm_output`; widen as needed. */
    on(
      event: 'llm_output',
      handler: (
        event: PluginHookLlmOutputEvent,
        ctx: PluginHookAgentContext,
      ) => void | Promise<void>,
    ): void
    on(event: string, handler: (...args: unknown[]) => void | Promise<void>): void
  }

  export interface PluginEntry {
    id: string
    name: string
    description: string
    register: (api: OpenClawPluginApi) => void
  }

  export function definePluginEntry(entry: PluginEntry): PluginEntry
}
