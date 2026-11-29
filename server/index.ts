import { createApp } from './app'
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

const port = Number(env.PORT || env.API_PORT || 8787)
createApp({
  store, provider,
  business: { id: env.BUSINESS_ID || 'farmacia-horizonte', name: env.BUSINESS_NAME || 'Farmácia Horizonte', segment: 'farmácia' },
  managerKey: env.MANAGER_KEY?.trim(), trainingKey: env.TRAINING_KEY?.trim(),
  origins: env.ALLOWED_ORIGINS?.split(',').map(origin => origin.trim()).filter(Boolean),
  publicUrl: env.PUBLIC_APP_URL,
  proxyHops: Number(env.TRUST_PROXY_HOPS) || undefined,
  serveDist: true,
}).listen(port, '0.0.0.0', () => console.log(`AtendeLab API em http://localhost:${port}`))
