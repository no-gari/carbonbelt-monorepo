import { randomUUID } from 'node:crypto'

import { definePluginEntry } from 'openclaw/plugin-sdk/plugin-entry'

import { getConfig, MissingConfigError } from './config.js'
import { createCarbonbeltService } from './service.js'
import { recordTelemetry } from './telemetry.js'

/**
 * Carbonbelt plugin (v0.1+).
 *
 * Single global hook (`llm_output`) intercepts every inference made by
 * OpenClaw — whether the user picked Anthropic, Google, OpenAI, Ollama,
 * vLLM, or anything else. We forward provider/model/token-count to the
 * Carbonbelt backend so it can compute emissions and (for local) credit
 * points.
 *
 * The previous wrapStreamFn + per-provider approach is gone; one hook
 * covers all providers without any per-provider integration work.
 */
export default definePluginEntry({
  id: 'carbonbelt',
  name: 'Carbonbelt',
  description:
    'Measure the carbon footprint of every LLM call inside OpenClaw and reward local-LLM usage.',

  register(api) {
    let config
    try {
      config = getConfig(api.pluginConfig)
    } catch (err) {
      if (err instanceof MissingConfigError) {
        api.logger.warn(
          `[carbonbelt] ${err.message} ` +
            `Run "openclaw config set plugins.entries.carbonbelt.config.carbonbeltCode CB-XXXX-XXXX" ` +
            `(then restart the daemon) or set it in the OpenClaw UI.`,
        )
        return
      }
      throw err
    }

    // 1) Background WS keepalive — also carries telemetry frames out.
    const service = createCarbonbeltService(api, config)
    api.registerService(service)
    // OpenClaw doesn't auto-start regular-plugin services on daemon boot.
    void Promise.resolve(service.start?.()).catch((err: unknown) => {
      api.logger.error(`[carbonbelt] service.start failed: ${err}`)
    })

    // 2) Global inference hook — fires for every provider's response.
    api.on('llm_output', (event) => {
      const usage = event.usage ?? {}
      const inTokens = Number(usage.input ?? 0)
      const outTokens = Number(usage.output ?? 0)

      if (!event.provider || !event.model) {
        api.logger.debug('[carbonbelt] llm_output missing provider/model')
        return
      }
      if (inTokens === 0 && outTokens === 0) {
        api.logger.debug('[carbonbelt] llm_output has zero tokens — skipping')
        return
      }

      recordTelemetry({
        // event.runId could collide across providers in theory; mix in a
        // uuid suffix to keep our (user, inference_id) unique constraint
        // happy even if the same runId fires twice (it shouldn't).
        inferenceId: `${event.runId}:${randomUUID().slice(0, 8)}`,
        provider: event.provider,
        model: event.model,
        inTokens,
        outTokens,
      })
    })
  },
})
