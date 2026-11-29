package br.com.atendelab.app;

import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.UUID;

@CapacitorPlugin(name = "TrainingSpeech")
public class TrainingSpeech extends Plugin {
    private final Handler main = new Handler(Looper.getMainLooper());
    private TextToSpeech engine;
    private boolean ready;
    private PluginCall pending;
    private String utterance;
    private final Runnable timeout = () -> {
        settle(utterance, "Não foi possível reproduzir a fala. A legenda continua disponível.");
        if (engine != null) engine.stop();
    };

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        if (text.trim().isEmpty() || text.length() > 350) {
            call.reject("Texto da fala inválido.");
            return;
        }
        main.post(() -> {
            cancel();
            pending = call;
            utterance = UUID.randomUUID().toString();
            main.postDelayed(timeout, 16000);
            if (ready) {
                play();
            } else if (engine == null) {
                engine = new TextToSpeech(getContext(), status -> main.post(() -> {
                    if (engine == null) return;
                    ready = status == TextToSpeech.SUCCESS;
                    if (!ready) {
                        engine.shutdown();
                        engine = null;
                        settle(utterance, "A voz está indisponível. Verifique a síntese de voz do Android.");
                        return;
                    }
                    engine.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                        @Override public void onStart(String id) {}
                        @Override public void onDone(String id) { main.post(() -> settle(id, null)); }
                        @Override public void onError(String id) {
                            main.post(() -> settle(id, "A voz em português está indisponível. A legenda continua disponível."));
                        }
                    });
                    play();
                }));
            }
        });
    }

    private void play() {
        if (pending == null) return;
        Locale locale = Locale.forLanguageTag("pt-BR");
        if (engine.setLanguage(locale) < TextToSpeech.LANG_AVAILABLE) {
            settle(utterance, "Instale a voz Português (Brasil) nas configurações do Android.");
            return;
        }
        engine.setSpeechRate(0.95f);
        if (engine.speak(pending.getString("text"), TextToSpeech.QUEUE_FLUSH, null, utterance) == TextToSpeech.ERROR) {
            settle(utterance, "A reprodução falhou. A legenda continua disponível.");
        }
    }

    private void settle(String id, String error) {
        if (pending == null || !utterance.equals(id)) return;
        PluginCall call = pending;
        pending = null;
        utterance = null;
        main.removeCallbacks(timeout);
        if (error == null) call.resolve();
        else call.reject(error);
    }

    private void cancel() {
        settle(utterance, null);
        if (engine != null && ready) engine.stop();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        main.post(() -> { cancel(); call.resolve(); });
    }

    @Override
    protected void handleOnDestroy() {
        main.post(() -> {
            cancel();
            if (engine != null) engine.shutdown();
            engine = null;
            ready = false;
        });
    }
}
