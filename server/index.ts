import { createApp } from './app'
import { createGeminiLiveAdapter, DEFAULT_GEMINI_EVAL_MODEL, DEFAULT_GEMINI_LIVE_MODEL } from './gemini'
import { createProvider } from './provider'
import { Store } from './store'

const env = process.env
const store = new Store(env.DATABASE_PATH || './data/atendelab.sqlite')
store.prune()
const retention = setInterval(() => store.prune(), 60 * 60 * 1000)
retention.unref()

const provider = env.GROQ_API_KEY?.trim() ? createProvider(
  env.GROQ_API_KEY.trim(),
  env.GROQ_CHAT_MODEL || 'openai/gpt-oss-20b',
  env.GROQ_TRANSCRIPTION_MODEL || 'whisper-large-v3-turbo',
) : undefined

const gemini = env.GEMINI_API_KEY?.trim() ? createGeminiLiveAdapter(
  env.GEMINI_API_KEY.trim(),
  env.GEMINI_LIVE_MODEL || DEFAULT_GEMINI_LIVE_MODEL,
  env.GEMINI_EVAL_MODEL || DEFAULT_GEMINI_EVAL_MODEL,
) : undefined

const allowDevProviders = env.NODE_ENV !== 'production'
const port = Number(env.PORT || env.API_PORT || 8787)
createApp({
  store, provider, gemini, allowDevProviders,
  business: { id: env.BUSINESS_ID || 'farmacia-horizonte', name: env.BUSINESS_NAME || 'Farmácia Horizonte', segment: 'farmácia' },
  managerKey: env.MANAGER_KEY?.trim(), trainingKey: env.TRAINING_KEY?.trim(),
  origins: env.ALLOWED_ORIGINS?.split(',').map(origin => origin.trim()).filter(Boolean),
  publicUrl: env.PUBLIC_APP_URL,
  proxyHops: Number(env.TRUST_PROXY_HOPS) || undefined,
  serveDist: true,
}).listen(port, '0.0.0.0', () => console.log(`AtendeLab API em http://localhost:${port}`))
