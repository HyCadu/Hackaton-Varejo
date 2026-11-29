import { Capacitor, registerPlugin } from '@capacitor/core'
import { maxAudioBytes, maxAudioSeconds } from '../shared/domain'

interface NativeSpeech {
  speak(options: { text: string; lang: string }): Promise<void>
  stop(): Promise<void>
}
const nativeSpeech = registerPlugin<NativeSpeech>('TrainingSpeech')

export interface TextToSpeech {
  speak(text: string): Promise<void>
  stop(): void
}

let cancelSpeech: (() => void) | undefined
const browserSpeech: TextToSpeech = {
  speak(text) {
    browserSpeech.stop()
    return new Promise((resolve, reject) => {
      if (!('speechSynthesis' in window) || !('SpeechSynthesisUtterance' in window)) {
        reject(new Error('A voz está indisponível neste navegador. Você pode acompanhar a legenda.'))
        return
      }
      const engine = window.speechSynthesis
      const speech = new SpeechSynthesisUtterance(text)
      speech.lang = 'pt-BR'
      speech.rate = .95
      const voices = engine.getVoices()
      speech.voice = voices.find(voice => /^pt[-_]br$/i.test(voice.lang) && voice.localService)
        ?? voices.find(voice => /^pt[-_]br$/i.test(voice.lang)) ?? null
      const done = (error?: Error) => {
        window.clearTimeout(timeout)
        if (cancelSpeech === cancel) cancelSpeech = undefined
        if (error) reject(error)
        else resolve()
      }
      const cancel = () => done()
      const onTimeout = () => {
        done(new Error('Não foi possível reproduzir a fala. A legenda continua disponível.'))
        engine.cancel()
      }
      let timeout = window.setTimeout(onTimeout, 4_000)
      cancelSpeech = cancel
      speech.onstart = () => {
        window.clearTimeout(timeout)
        timeout = window.setTimeout(onTimeout, 16_000)
      }
      speech.onend = () => done()
      speech.onerror = () => done(new Error('A voz está indisponível. Confira as vozes em português do aparelho ou leia a legenda.'))
      engine.speak(speech)
    })
  },
  stop() {
    cancelSpeech?.()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  },
}

export const tts: TextToSpeech = Capacitor.getPlatform() === 'android'
  ? { speak: text => nativeSpeech.speak({ text, lang: 'pt-BR' }), stop: () => { void nativeSpeech.stop().catch(() => undefined) } }
  : browserSpeech

export async function recordSpeech(onAudio: (audio: Blob) => void, onError: (message: string) => void) {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
    throw new Error('O microfone precisa de HTTPS e um navegador compatível. Você pode responder por texto.')
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  const mimeType = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(type => MediaRecorder.isTypeSupported(type))
  let recorder: MediaRecorder
  const release = () => stream.getTracks().forEach(track => track.stop())
  try { recorder = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 64_000 } : undefined) }
  catch (error) { release(); throw error }
  let discarded = false
  const chunks: Blob[] = []
  const start = performance.now()
  const stop = () => {
    if (recorder.state !== 'inactive') recorder.stop()
    release()
  }
  const timer = window.setTimeout(stop, maxAudioSeconds * 1000)
  recorder.ondataavailable = event => { if (event.data.size > 0) chunks.push(event.data) }
  recorder.onstop = () => {
    window.clearTimeout(timer)
    release()
    if (discarded) return
    const audio = new Blob(chunks, { type: recorder.mimeType || mimeType || '' })
    if (audio.size < 128 || performance.now() - start < 350) onError('A gravação ficou muito curta. Grave de novo ou digite sua resposta.')
    else if (audio.size > maxAudioBytes) onError('A gravação passou de 3 MB. Grave uma resposta menor.')
    else onAudio(audio)
  }
  recorder.onerror = () => {
    discarded = true
    window.clearTimeout(timer)
    release()
    onError('A gravação foi interrompida. Você pode responder por texto.')
  }
  try { recorder.start() }
  catch (error) { window.clearTimeout(timer); release(); throw error }
  return { stop, cancel() { discarded = true; window.clearTimeout(timer); stop() } }
}
