/**
 * SHIELD AI — Chat UI, typing effect, history
 */
document.addEventListener('DOMContentLoaded', () => {

    const params = new URLSearchParams(window.location.search);

    const isGuest = params.get("guest") === "true";
// =========================
// GUEST MODE
// =========================

if (isGuest) {
// Hide FAQ Training
document.getElementById("faq-menu")?.remove();

// Hide Settings
document.getElementById("settings-menu")?.remove();

// Hide Logout
document.getElementById("logout-btn")?.remove();

// Hide User Profile
document.getElementById("user-profile")?.remove();

// Hide Sessions Card
document.getElementById("stat-sessions")
    ?.closest(".stat-card")
    ?.remove();

}

    if (!isGuest) {
        if (!ShieldApp.requireAuth()) return;
    }

  const messagesEl = document.getElementById('messages');
  const inputEl = document.getElementById('chat-input');
  const sendBtn = document.getElementById('send-btn');
  const micBtn = document.getElementById('mic-btn');
  const speakBtn = document.getElementById('speak-btn');
  const langSelect = document.getElementById('response-language');
  const voiceGender = document.getElementById('voice-gender');
  const sessionList = document.getElementById('session-list');
  const newChatBtn = document.getElementById('new-chat-btn');
  const statSessions = document.getElementById('stat-sessions');
  const statLang = document.getElementById('stat-lang');

  let currentChatId = null;
  let lastAssistantReply = '';
  let isSending = false;

 const user = ShieldApp.getUser();

// ================================
// LOAD USER PROFILE (TOP RIGHT)
// ================================

if (user) {

  const profileName =
    document.getElementById("profile-name");

  const profileEmail =
    document.getElementById("profile-email");

  const userAvatar =
    document.getElementById("user-avatar");

  if (profileName)
    profileName.textContent =
      user.username || "User";

  if (profileEmail)
    profileEmail.textContent =
      user.email || "";

  if (userAvatar)
    userAvatar.textContent =
      (user.username || "U")
        .charAt(0)
        .toUpperCase();

}

if (user?.preferredLanguage) {
  langSelect.value = user.preferredLanguage;
  statLang.textContent = user.preferredLanguage.toUpperCase();
}
  const formatTime = (d = new Date()) =>
    d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const scrollToBottom = () => {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  };

  const appendMessage = (role, content, meta = '') => {
    const div = document.createElement('div');
    div.className = `message ${role}`;
    div.innerHTML = `<div class="content"></div><span class="time">${formatTime()}</span>${meta ? `<span class="meta-tag">${meta}</span>` : ''}`;
    const contentEl = div.querySelector('.content');
    messagesEl.appendChild(div);
    scrollToBottom();
    return contentEl;
  };

  const typeWriter = (el, text, speed = 18) =>
    new Promise((resolve) => {
      let i = 0;
      el.textContent = '';
      const tick = () => {
        if (i < text.length) {
          el.textContent += text.charAt(i);
          i += 1;
          scrollToBottom();
          setTimeout(tick, speed);
        } else resolve();
      };
      tick();
    });

  const showTyping = () => {
    const el = document.createElement('div');
    el.className = 'typing-indicator';
    el.id = 'typing';
    el.innerHTML = '<span></span><span></span><span></span>';
    messagesEl.appendChild(el);
    scrollToBottom();
  };

  const hideTyping = () => {
    document.getElementById('typing')?.remove();
  };

  const renderSessions = (chats) => {
    sessionList.querySelectorAll('.session-item').forEach((n) => n.remove());
    chats.forEach((chat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `session-item${chat._id === currentChatId ? ' active' : ''}`;
      btn.textContent = chat.title || 'Conversation';
      btn.dataset.id = chat._id;
      btn.addEventListener('click', () => loadChat(chat._id));
      sessionList.appendChild(btn);
    });
    statSessions.textContent = String(chats.length);
  };

const loadHistory = async () => {

    // Guest users don't have chat history
    if (isGuest) return;

    try {

        const data = await ShieldApp.api('/api/chat/history');

        renderSessions(data.chats || []);

    } catch {

        /* ignore */

    }

};
 const loadChat = async (id) => {

    // Guests cannot open previous chats
    if (isGuest) return;

    try {
      const data = await ShieldApp.api(`/api/chat/${id}`);
      currentChatId = data.chat._id;
      messagesEl.innerHTML = '';
      data.chat.messages.forEach((m) => {
        const meta = m.detectedLanguage ? `Lang: ${m.detectedLanguage}` : '';
        const el = appendMessage(m.role, '', meta);
        el.textContent = m.content;
        if (m.role === 'assistant') lastAssistantReply = m.content;
      });
      await loadHistory();
      scrollToBottom();
    } catch (err) {
      console.error(err);
    }
  };

  const sendMessage = async () => {
    const text = inputEl.value.trim();
    if (!text || isSending) return;

    isSending = true;
    sendBtn.disabled = true;
    appendMessage('user', '').textContent = text;
    inputEl.value = '';
    showTyping();

    try {
  let endpoint;

let payload;

if (isGuest) {

    endpoint = "/api/chat/guest";

    payload = {

        message: text

    };

} else {

    endpoint = "/api/chat/message";

    payload = {

        message: text,

        chatId: currentChatId,

        customerId: localStorage.getItem("customerId"),

        sessionId: ShieldApp.getSessionId(),

        targetLanguage: langSelect.value,

    };

}

const data = await ShieldApp.api(endpoint, {

    method: "POST",

    body: JSON.stringify(payload),

});

      if (!isGuest) {
    currentChatId = data.chatId;
}
      hideTyping();

      const meta = data.meta
        ? `Intent: ${data.meta.intent} · ${Math.round((data.meta.confidence || 0) * 100)}% · ${data.meta.detectedLanguage}`
        : '';
      const contentEl = appendMessage('assistant', '', meta);
      await typeWriter(contentEl, data.reply);
      lastAssistantReply = data.reply;

      const autoSpeak = localStorage.getItem('shield_auto_speak') === '1';
      if (autoSpeak) {
        ShieldVoice.speak(data.reply, langSelect.value, voiceGender.value);
      }

      await loadHistory();
    } catch (err) {
      hideTyping();
      appendMessage('assistant', '').textContent = `Error: ${err.message}`;
    } finally {
      isSending = false;
      sendBtn.disabled = false;
      inputEl.focus();
    }
  };

  sendBtn.addEventListener('click', sendMessage);
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  newChatBtn.addEventListener('click', () => {
    currentChatId = null;
    ShieldApp.newSession();
    messagesEl.innerHTML = '';
    lastAssistantReply = '';
    const welcome =
      "Hello! I'm SHIELD AI, your cybersecurity assistant. How can I help you stay secure today?";
    typeWriter(appendMessage('assistant', ''), welcome);
  });

  micBtn.addEventListener('click', () => {
    if (!ShieldVoice.isSupported()) {
      alert('Voice recognition is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    micBtn.classList.toggle('active');
    ShieldVoice.toggleListening(langSelect.value, {
      onResult: (text, isFinal) => {
        inputEl.value = text;
        if (isFinal) {
          micBtn.classList.remove('active');
          ShieldVoice.stopListening();
          sendMessage();
        }
      },
      onError: () => micBtn.classList.remove('active'),
    });
  });

  speakBtn.addEventListener('click', () => {
    if (lastAssistantReply) {
      ShieldVoice.speak(lastAssistantReply, langSelect.value, voiceGender.value);
    }
  });

  langSelect.addEventListener('change', () => {
    statLang.textContent = langSelect.value.toUpperCase();
  });

  if (!isGuest) {

    loadHistory();

}

newChatBtn.click();

// ================================
// PROFILE DROPDOWN
// ================================

const userProfile =
document.getElementById("user-profile");

const profileDropdown =
document.getElementById("profile-dropdown");

const profileLogout =
document.getElementById("profile-logout");

if(userProfile){

userProfile.addEventListener("click",()=>{

profileDropdown.classList.toggle("show");

});

}

document.addEventListener("click",(e)=>{

if(userProfile && !userProfile.contains(e.target)){

profileDropdown?.classList.remove("show");

}

});

if(profileLogout){

profileLogout.addEventListener("click",()=>{

ShieldApp.clearAuth();

window.location.href="login.html";

});

}
});  