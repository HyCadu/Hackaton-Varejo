# AtendeLab

Treinamento de atendimento para o pequeno varejo. O MVP inclui três missões de balcão de farmácia, um cliente 3D por missão, avaliação em cinco competências e um painel que associa relatos anônimos a práticas.

## Rodar a versão web

Requer Node.js 22.13 ou superior e npm. O projeto foi desenvolvido com React 19, React Three Fiber 9, Drei 10, Vite 7, Tailwind 4 e Capacitor 8. As versões resolvidas estão no `package-lock.json`.

```powershell
npm.cmd ci
npm.cmd run dev
```

Abra [localhost:5173](http://localhost:5173). As três missões, o formulário e o painel demonstrativo estão disponíveis sem configuração. As falas seguem roteiros e a avaliação demonstrativa aplica critérios simples às respostas digitadas. Os exemplos fictícios têm identificação no painel. O navegador guarda os resultados e relatos locais da demonstração.

## Usar a Groq

1. Copie `.env.example` para `.env` na raiz.
2. Preencha `GROQ_API_KEY` e dois códigos fortes e distintos em `TRAINING_KEY` e `MANAGER_KEY`. Use o primeiro na abertura da missão e o segundo no painel real.
3. Reinicie `npm run dev`. O cabeçalho deve mostrar **IA disponível**. Selecione **IA com Groq** na preparação da missão.
4. Toque em **Gravar resposta** e, ao terminar, toque em **Finalizar gravação**. Revise ou corrija a transcrição e confirme em **Enviar resposta**. O modo texto está disponível durante toda a sessão.

O servidor usa o SDK da Groq com `whisper-large-v3-turbo` para a gravação e `openai/gpt-oss-20b` para as falas e a avaliação. Os dois modelos são configuráveis. O GPT-OSS usa JSON Schema estrito. Outros modelos devem oferecer JSON Object Mode. O servidor aplica Zod a todas as respostas, calcula a soma e usa somente trechos do participante como evidência. Falhas na resposta ou na avaliação permitem retomar ou tentar novamente e aparecem na interface. [Groq Speech to Text](https://console.groq.com/docs/speech-to-text) · [Groq Structured Outputs](https://console.groq.com/docs/structured-outputs)

O microfone requer um contexto seguro, como HTTPS ou localhost. A voz usa a síntese do navegador na web e a voz instalada no Android no app. Instale a voz Português (Brasil) no aparelho se ela estiver indisponível. A legenda e a entrada por texto mantêm a missão utilizável.

## Compartilhar por HTTPS

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

O mesmo servidor Node serve o frontend e as rotas `/api`. A porta padrão é 8787 e `PORT` tem precedência sobre `API_PORT`. Use um host Node com HTTPS e disco persistente para `DATABASE_PATH`. Configure `PUBLIC_APP_URL` com a origem pública antes de distribuir o link ou QR Code do formulário. Se houver um proxy conhecido, configure `TRUST_PROXY_HOPS` para a topologia do host.

O MVP usa um estabelecimento por instância com dados em SQLite. Configure `BUSINESS_ID`, `BUSINESS_NAME` e um arquivo de banco por estabelecimento. Para compartilhar resultados entre aparelhos, todos usam a mesma instância HTTPS. O painel real exige o código do gestor. A sessão individual usa um token aleatório próprio. Formulários são anônimos e vinculados ao estabelecimento da instância.

## Dados de treinamento

Áudio e respostas do modo IA são enviados à Groq para processar a simulação. O servidor descarta o áudio bruto após a transcrição. O banco mantém a conversa e suas evidências por até 7 dias e os resultados resumidos e feedbacks por até 90 dias, com limpeza na inicialização e a cada hora. Evite inserir nomes, contatos, dados de saúde ou identificação de funcionários. A nota descreve o desempenho na conversa de treino.

As missões treinam acolhimento, encaminhamento ao farmacêutico e comunicação de próximos passos. O servidor bloqueia padrões de orientação clínica e promessas incompatíveis com o cenário. O recurso é educacional e o bloqueio textual tem cobertura limitada. Use os medicamentos fictícios e os contextos definidos nas missões.

## Android

O projeto Capacitor está em `android/`. Instale o Android Studio, o SDK API 36 e o JDK 21. No Android Studio, selecione o JDK 21 para o Gradle. O Gradle 8.14 do projeto requer uma versão de Java compatível. [Capacitor](https://capacitorjs.com/docs/getting-started/environment-setup) · [Matriz Gradle](https://docs.gradle.org/current/userguide/compatibility.html)

```powershell
npm.cmd ci
npm.cmd run android:sync
npx.cmd cap open android
```

No Android Studio, selecione **Run** em um emulador ou aparelho. Para compilar no terminal, configure `JAVA_HOME` e `ANDROID_HOME`, execute `.\gradlew.bat :app:assembleDebug` dentro de `android/` e procure o APK em `android/app/build/outputs/apk/debug/app-debug.apk`.

A demonstração fica empacotada no app. Para a IA, adicione `VITE_API_BASE_URL=https://seu-servidor` ao ambiente de build, permita `https://localhost` em `ALLOWED_ORIGINS` no servidor e rode `npm run android:sync` novamente. As credenciais da Groq e do gestor são variáveis do servidor.

## Verificação

```powershell
npm.cmd run build
npm.cmd test
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

Os testes de API exercitam a persistência SQLite e substituem as chamadas da Groq por respostas controladas. Os testes de navegador exercitam a jornada, a gravação com um microfone de teste, revisão e correção, perda de conexão, permissão negada e fallback 2D. Para usar um Chrome instalado, configure `CHROME_PATH` com o caminho do executável.

Nesta entrega, passaram 7 testes de API e 5 testes no Chrome. O layout de produção foi conferido a 360 e 430 px, e o Gradle gerou o APK de depuração. Uma versão de teste abriu no emulador. A instabilidade do sistema Android no emulador impediu concluir o reteste do microfone e da reprodução de voz após os ajustes de permissões. A validação ponta a ponta com a Groq depende de credenciais no servidor. O teste no Safari iOS ainda requer um aparelho.
