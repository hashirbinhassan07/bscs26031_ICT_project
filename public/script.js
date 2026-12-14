// -----------------------------------------------------------
// 1. Grab the HTML elements we need
// -----------------------------------------------------------
const chatMessages = document.getElementById("chat-messages");
const welcomeBox = document.getElementById("welcome-box");
const chatForm = document.getElementById("chat-form");
const messageInput = document.getElementById("message-input");
const sendBtn = document.getElementById("send-btn");
const newChatBtn = document.getElementById("new-chat-btn");
const themeToggleBtn = document.getElementById("theme-toggle-btn");
const themeIcon = document.getElementById("theme-icon");
const themeLabel = document.getElementById("theme-label");
const starterChips = document.querySelectorAll(".chip");

// Use a relative path when served by FastAPI on port 8000,
// otherwise point directly to the FastAPI server URL.
const CHAT_API_URL =
  window.location.port === "8000" ? "/chat" : "http://127.0.0.1:8000/chat";

// Each chat session gets a unique ID so the backend keeps its history separate.
let sessionId = createSessionId();
let isSending = false;

// -----------------------------------------------------------
// 2. Theme handling (Light / Dark)
// -----------------------------------------------------------
function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("chat-theme", theme);

  if (theme === "dark") {
    themeIcon.textContent = "☀️";
    themeLabel.textContent = "Light";
  } else {
    themeIcon.textContent = "🌙";
    themeLabel.textContent = "Dark";
  }
}

function initTheme() {
  const savedTheme = localStorage.getItem("chat-theme");
  if (savedTheme === "dark" || savedTheme === "light") {
    applyTheme(savedTheme);
    return;
  }

  // Default to the black & maroon dark theme
  applyTheme("dark");
}

function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  applyTheme(currentTheme === "dark" ? "light" : "dark");
}

// -----------------------------------------------------------
// 3. Helper functions
// -----------------------------------------------------------
function createSessionId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    return window.crypto.randomUUID();
  }
  return "session-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

function getCurrentTime() {
  return new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function scrollToBottom() {
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideWelcomeBox() {
  if (welcomeBox) {
    welcomeBox.style.display = "none";
  }
}

function autoResizeInput() {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 130) + "px";
}

function setLoadingState(loading) {
  isSending = loading;
  sendBtn.disabled = loading;
  messageInput.disabled = loading;
}

// -----------------------------------------------------------
// 3. Functions to add messages and typing indicator to the UI
// -----------------------------------------------------------
function addMessage(text, sender, isError = false) {
  hideWelcomeBox();

  const row = document.createElement("div");
  row.className = `message-row ${sender}`;
  if (isError) {
    row.classList.add("error");
  }

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = sender === "user" ? "You" : "AI";

  const content = document.createElement("div");
  content.className = "message-content";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

  const time = document.createElement("span");
  time.className = "timestamp";
  time.textContent = getCurrentTime();

  content.appendChild(bubble);
  content.appendChild(time);

  row.appendChild(avatar);
  row.appendChild(content);

  chatMessages.appendChild(row);
  scrollToBottom();
  return row;
}

function addTypingIndicator() {
  hideWelcomeBox();

  const row = document.createElement("div");
  row.className = "message-row bot";

  const avatar = document.createElement("div");
  avatar.className = "msg-avatar";
  avatar.textContent = "AI";

  const content = document.createElement("div");
  content.className = "message-content";

  const bubble = document.createElement("div");
  bubble.className = "bubble";

  const dots = document.createElement("div");
  dots.className = "typing-dots";
  dots.setAttribute("aria-label", "AI is thinking");
  dots.innerHTML = "<span></span><span></span><span></span>";

  bubble.appendChild(dots);
  content.appendChild(bubble);
  row.appendChild(avatar);
  row.appendChild(content);

  chatMessages.appendChild(row);
  scrollToBottom();
  return row;
}

// -----------------------------------------------------------
// 4. Send a message to the FastAPI backend
// -----------------------------------------------------------
async function sendMessage(customText = null) {
  if (isSending) return;

  const text = (customText !== null ? customText : messageInput.value).trim();
  if (!text) return;

  // Show the user's message right away
  addMessage(text, "user");

  // Clear and reset the input box
  if (customText === null) {
    messageInput.value = "";
    autoResizeInput();
  }

  setLoadingState(true);
  const typingRow = addTypingIndicator();

  try {
    const response = await fetch(CHAT_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        message: text,
        session_id: sessionId,
      }),
    });

    if (!response.ok) {
      throw new Error(`Server responded with status ${response.status}`);
    }

    const data = await response.json();
    typingRow.remove();
    addMessage(data.answer || "No answer returned from the server.", "bot");
  } catch (error) {
    typingRow.remove();
    addMessage(
      `Could not reach the chatbot server (${error.message}). Make sure the backend is running.`,
      "bot",
      true
    );
  } finally {
    setLoadingState(false);
    messageInput.focus();
  }
}

// -----------------------------------------------------------
// 5. Start a fresh chat
// -----------------------------------------------------------
function startNewChat() {
  if (isSending) return;

  sessionId = createSessionId();

  // Remove all message rows while keeping the welcome box
  const messageRows = chatMessages.querySelectorAll(".message-row");
  messageRows.forEach((row) => row.remove());

  if (welcomeBox) {
    welcomeBox.style.display = "block";
  }

  messageInput.value = "";
  autoResizeInput();
  messageInput.focus();
}

// -----------------------------------------------------------
// 6. Event Listeners
// -----------------------------------------------------------
chatForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage();
});

// Send on Enter, allow new line with Shift + Enter
messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

messageInput.addEventListener("input", autoResizeInput);
newChatBtn.addEventListener("click", startNewChat);
themeToggleBtn.addEventListener("click", toggleTheme);

starterChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    const promptText = chip.getAttribute("data-prompt");
    sendMessage(promptText);
  });
});

// Load saved/system theme and focus the input box when the page loads
initTheme();
messageInput.focus();
