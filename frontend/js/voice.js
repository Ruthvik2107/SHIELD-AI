/**
 * SHIELD AI — Web Speech API (voice input / output)
 */
const ShieldVoice = (() => {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const synth = window.speechSynthesis;

  let recognition = null;
  let listening = false;
  let onResult = null;
  let onError = null;

  const isSupported = () => !!(SpeechRecognition && synth);

  const initRecognition = (langCode = 'en') => {
    if (!SpeechRecognition) return null;
    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = ShieldTranslate.getSpeechLocale(langCode);

    recognition.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      if (onResult) onResult(transcript, event.results[event.results.length - 1]?.isFinal);
    };

    recognition.onerror = (e) => {
      listening = false;
      if (onError) onError(e.error);
    };

    recognition.onend = () => {
      listening = false;
      updateVisualizer(false);
    };

    return recognition;
  };

  const startListening = (langCode, callbacks = {}) => {
    if (!SpeechRecognition) {
      callbacks.onError?.('not-supported');
      return;
    }
    onResult = callbacks.onResult;
    onError = callbacks.onError;
    initRecognition(langCode);
    try {
      recognition.start();
      listening = true;
      updateVisualizer(true);
    } catch (err) {
      callbacks.onError?.(err.message);
    }
  };

  const stopListening = () => {
    if (recognition && listening) {
      recognition.stop();
    }
    listening = false;
    updateVisualizer(false);
  };

  const toggleListening = (langCode, callbacks) => {
    if (listening) {
      stopListening();
    } else {
      startListening(langCode, callbacks);
    }
    return !listening;
  };

  const pickVoice = (langCode, gender) => {
    const voices = synth.getVoices();
    const locale = ShieldTranslate.getSpeechLocale(langCode);
    const prefix = locale.split('-')[0];

    const match = voices.filter((v) => v.lang.startsWith(prefix));
    if (!match.length) return voices[0];

    const female = match.find((v) => /female|woman|zira|samantha|neural/i.test(v.name));
    const male = match.find((v) => /male|man|david|mark|neural/i.test(v.name));

    if (gender === 'male' && male) return male;
    if (gender === 'female' && female) return female;
    return match[0];
  };

  const speak = (text, langCode = 'en', gender = 'female') => {
    if (!synth || !text) return;
    synth.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = ShieldTranslate.getSpeechLocale(langCode);
    const voice = pickVoice(langCode, gender);
    if (voice) utter.voice = voice;
    utter.rate = 0.95;
    utter.pitch = gender === 'male' ? 0.85 : 1.05;
    synth.speak(utter);
  };

  const updateVisualizer = (active) => {
    const viz = document.getElementById('voice-viz');
    if (!viz) return;
    viz.classList.toggle('hidden', !active);
    viz.classList.toggle('listening', active);
  };

  if (synth) {
    synth.onvoiceschanged = () => {};
  }

  return {
    isSupported,
    startListening,
    stopListening,
    toggleListening,
    speak,
    get listening() {
      return listening;
    },
  };
})();

window.ShieldVoice = ShieldVoice;
