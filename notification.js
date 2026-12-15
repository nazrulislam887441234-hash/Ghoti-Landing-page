import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const firebaseConfig = {
            apiKey: "AIzaSyBUhNhYvuo_FTvZ5RZR6Gn-4hsUY21S0XE",
            authDomain: "ghotimarket.firebaseapp.com",
            databaseURL: "https://ghotimarket-default-rtdb.firebaseio.com",
            projectId: "ghotimarket",
            storageBucket: "ghotimarket.firebasestorage.app",
            messagingSenderId: "481257644093",
            appId: "1:481257644093:web:0dfc3699d6b3c86afeca54",
            measurementId: "G-4SR8V2EKC1"
        };


const YOUTUBE_TUTORIAL_URL = "https://youtube.com/@ghotimarket";

const COLLECTIONS = {
  USERS: "landing_users",
  TELEGRAMS: "notification_telegrams"
};

// ============================================================================
// 2. FIREBASE INITIALIZATION
// ============================================================================

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// ============================================================================
// 3. DOM ELEMENTS & STATE
// ============================================================================

const els = {
  authLoadingScreen: document.getElementById("auth-loading-screen"),
  authErrorScreen: document.getElementById("auth-error-screen"),
  authErrorMessage: document.getElementById("auth-error-message"),
  retryAuthBtn: document.getElementById("retry-auth-btn"),
  appShell: document.getElementById("app-shell"),

  existingConfigView: document.getElementById("existing-config-view"),
  showUpdateFormBtn: document.getElementById("show-update-form-btn"),

  configFormView: document.getElementById("config-form-view"),
  emptyStateBanner: document.getElementById("empty-state-banner"),
  formHeading: document.getElementById("form-heading"),
  formSubtitle: document.getElementById("form-subtitle"),

  form: document.getElementById("telegram-config-form"),
  botTokenInput: document.getElementById("bot-token-input"),
  botTokenError: document.getElementById("bot-token-error"),
  chatIdInput: document.getElementById("chat-id-input"),
  chatIdError: document.getElementById("chat-id-error"),

  saveConfigBtn: document.getElementById("save-config-btn"),
  saveConfigBtnText: document.getElementById("save-config-btn-text"),
  saveBtnSpinner: document.querySelector("#save-config-btn .btn-spinner"),
  cancelUpdateBtn: document.getElementById("cancel-update-btn"),

  youtubeTutorialBtn: document.getElementById("youtube-tutorial-btn"),
  footerYear: document.getElementById("footer-year"),

  confirmModal: document.getElementById("confirm-modal"),
  modalCancelBtn: document.getElementById("modal-cancel-btn"),
  modalConfirmBtn: document.getElementById("modal-confirm-btn"),
  modalConfirmSpinner: document.querySelector("#modal-confirm-btn .btn-spinner"),

  toastContainer: document.getElementById("toast-container")
};

const state = {
  currentUser: null,
  hasExistingConfig: false,
  isSubmitting: false,
  pendingUpdatePayload: null
};

// ============================================================================
// 4. INITIALIZATION & AUTHENTICATION GUARD
// ============================================================================

function initStaticUI() {
  els.footerYear.textContent = new Date().getFullYear();
  els.youtubeTutorialBtn.href = YOUTUBE_TUTORIAL_URL;
}

async function verifyUserAndLoadConfig(user) {
  try {
    // 1. Verify user profile exists in landing_users/{uid}
    const userDocRef = doc(db, COLLECTIONS.USERS, user.uid);
    const userSnap = await getDoc(userDocRef);

    if (!userSnap.exists()) {
      window.location.replace("/signup");
      return;
    }

    state.currentUser = user;

    // 2. Check existing Telegram configuration in notification_telegrams/{uid}
    const telegramDocRef = doc(db, COLLECTIONS.TELEGRAMS, user.uid);
    const telegramSnap = await getDoc(telegramDocRef);

    // Reveal the app shell only after auth + user validation pass
    els.authLoadingScreen.hidden = true;
    els.authErrorScreen.hidden = true;
    els.appShell.hidden = false;

    if (telegramSnap.exists()) {
      state.hasExistingConfig = true;
      renderExistingConfigView();
    } else {
      state.hasExistingConfig = false;
      renderSetupFormView();
    }
  } catch (error) {
    els.authLoadingScreen.hidden = true;
    els.appShell.hidden = true;
    els.authErrorScreen.hidden = false;
    els.authErrorMessage.textContent = mapFirebaseErrorToBangla(error);
  }
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    window.location.replace("/login");
    return;
  }
  verifyUserAndLoadConfig(user);
});

els.retryAuthBtn.addEventListener("click", () => {
  if (!auth.currentUser) {
    window.location.replace("/login");
    return;
  }
  els.authErrorScreen.hidden = true;
  els.authLoadingScreen.hidden = false;
  verifyUserAndLoadConfig(auth.currentUser);
});

// ============================================================================
// 5. VIEW RENDERING (CASE A & CASE B)
// ============================================================================

function renderExistingConfigView() {
  els.configFormView.hidden = true;
  els.existingConfigView.hidden = false;
  resetFormState();
}

function renderSetupFormView() {
  els.existingConfigView.hidden = true;
  els.configFormView.hidden = false;
  els.emptyStateBanner.hidden = false;
  els.cancelUpdateBtn.hidden = true;
  els.formHeading.textContent = "Set Up Telegram Notifications";
  els.formSubtitle.textContent = "Enter your Bot Token and Chat ID to enable order alerts.";
  els.saveConfigBtnText.textContent = "Save Configuration";
  resetFormState();
}

function renderUpdateFormView() {
  els.existingConfigView.hidden = true;
  els.configFormView.hidden = false;
  els.emptyStateBanner.hidden = true;
  els.cancelUpdateBtn.hidden = false;
  els.formHeading.textContent = "Update Telegram Configuration";
  els.formSubtitle.textContent = "Enter your new Bot Token and Chat ID. Both fields are required.";
  els.saveConfigBtnText.textContent = "Update Configuration";
  // Strictly keep inputs empty—never populate existing secrets
  resetFormState();
  els.botTokenInput.focus();
}

function resetFormState() {
  els.form.reset();
  els.botTokenInput.value = "";
  els.chatIdInput.value = "";
  clearFieldErrors();
}

// ============================================================================
// 6. VALIDATION
// ============================================================================

function clearFieldErrors() {
  els.botTokenInput.classList.remove("is-invalid");
  els.chatIdInput.classList.remove("is-invalid");
  els.botTokenError.hidden = true;
  els.botTokenError.textContent = "";
  els.chatIdError.hidden = true;
  els.chatIdError.textContent = "";
}

function showFieldError(inputEl, errorEl, message) {
  inputEl.classList.add("is-invalid");
  errorEl.textContent = message;
  errorEl.hidden = false;
}

/**
 * Validates Bot Token and Chat ID without using unsafe parseInt() on partial strings.
 * Accepts positive or negative safe integers for Telegram Chat IDs.
 */
function validateTelegramForm(rawToken, rawChatId) {
  clearFieldErrors();
  let isValid = true;

  const token = rawToken.trim();
  const chatIdStr = rawChatId.trim();

  if (!token) {
    showFieldError(
      els.botTokenInput,
      els.botTokenError,
      "Telegram Bot Token cannot be empty."
    );
    isValid = false;
  }

  let parsedChatId = null;

  if (!chatIdStr) {
    showFieldError(
      els.chatIdInput,
      els.chatIdError,
      "Telegram Chat ID cannot be empty."
    );
    isValid = false;
  } else if (!/^-?\d+$/.test(chatIdStr)) {
    showFieldError(
      els.chatIdInput,
      els.chatIdError,
      "Chat ID must be a valid integer (digits only, optional leading minus sign)."
    );
    isValid = false;
  } else {
    const numericValue = Number(chatIdStr);
    if (!Number.isSafeInteger(numericValue)) {
      showFieldError(
        els.chatIdInput,
        els.chatIdError,
        "Chat ID is outside the valid integer range."
      );
      isValid = false;
    } else {
      parsedChatId = numericValue;
    }
  }

  if (!isValid) {
    return null;
  }

  return {
    TELEGRAM_BOT_TOKEN: token,
    TELEGRAM_CHAT_ID: parsedChatId
  };
}

// ============================================================================
// 7. FIRESTORE SAVE & UPDATE OPERATIONS
// ============================================================================

function setSubmittingState(submitting) {
  state.isSubmitting = submitting;
  els.botTokenInput.disabled = submitting;
  els.chatIdInput.disabled = submitting;
  els.saveConfigBtn.disabled = submitting;
  els.cancelUpdateBtn.disabled = submitting;
  els.saveBtnSpinner.hidden = !submitting;

  els.modalConfirmBtn.disabled = submitting;
  els.modalCancelBtn.disabled = submitting;
  els.modalConfirmSpinner.hidden = !submitting;
}

async function createTelegramConfig(payload) {
  if (state.isSubmitting || !state.currentUser) return;
  setSubmittingState(true);

  try {
    const docRef = doc(db, COLLECTIONS.TELEGRAMS, state.currentUser.uid);

    // Double-check existence to prevent accidental overwrite if state changed
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        TELEGRAM_BOT_TOKEN: payload.TELEGRAM_BOT_TOKEN,
        TELEGRAM_CHAT_ID: payload.TELEGRAM_CHAT_ID
      });
    } else {
      await setDoc(docRef, {
        TELEGRAM_BOT_TOKEN: payload.TELEGRAM_BOT_TOKEN,
        TELEGRAM_CHAT_ID: payload.TELEGRAM_CHAT_ID,
        createdAt: serverTimestamp()
      });
    }

    state.hasExistingConfig = true;
    showToast("Telegram কনফিগারেশন সফলভাবে সংরক্ষিত হয়েছে।", "success");
    renderExistingConfigView();
  } catch (error) {
    showToast(mapFirebaseErrorToBangla(error), "error");
  } finally {
    setSubmittingState(false);
  }
}

async function updateTelegramConfig(payload) {
  if (state.isSubmitting || !state.currentUser) return;
  setSubmittingState(true);

  try {
    const docRef = doc(db, COLLECTIONS.TELEGRAMS, state.currentUser.uid);

    // Update ONLY the two credential fields; preserve createdAt and any other fields
    await updateDoc(docRef, {
      TELEGRAM_BOT_TOKEN: payload.TELEGRAM_BOT_TOKEN,
      TELEGRAM_CHAT_ID: payload.TELEGRAM_CHAT_ID
    });

    closeConfirmModal();
    showToast("Telegram কনফিগারেশন সফলভাবে আপডেট করা হয়েছে।", "success");
    renderExistingConfigView();
  } catch (error) {
    closeConfirmModal();
    showToast(mapFirebaseErrorToBangla(error), "error");
  } finally {
    state.pendingUpdatePayload = null;
    setSubmittingState(false);
  }
}

// ============================================================================
// 8. CUSTOM MODAL & TOAST SYSTEM
// ============================================================================

function openConfirmModal(payload) {
  state.pendingUpdatePayload = payload;
  els.confirmModal.hidden = false;
  els.modalConfirmBtn.focus();
}

function closeConfirmModal() {
  if (state.isSubmitting) return;
  els.confirmModal.hidden = true;
  state.pendingUpdatePayload = null;
}

function showToast(message, type = "success") {
  const toast = document.createElement("div");
  toast.className = `toast toast-${type} bangla-text`;
  toast.setAttribute("role", "status");

  const iconSvg =
    type === "success"
      ? `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
           <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
           <polyline points="22 4 12 14.01 9 11.01"></polyline>
         </svg>`
      : `<svg class="toast-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
           <circle cx="12" cy="12" r="10"></circle>
           <line x1="12" y1="8" x2="12" y2="12"></line>
           <line x1="12" y1="16" x2="12.01" y2="16"></line>
         </svg>`;

  const msgSpan = document.createElement("span");
  msgSpan.className = "toast-message";
  msgSpan.textContent = message;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "toast-close";
  closeBtn.setAttribute("aria-label", "Close notification");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => toast.remove());

  toast.insertAdjacentHTML("afterbegin", iconSvg);
  toast.appendChild(msgSpan);
  toast.appendChild(closeBtn);

  els.toastContainer.appendChild(toast);

  setTimeout(() => {
    if (toast.isConnected) {
      toast.remove();
    }
  }, 5000);
}

function mapFirebaseErrorToBangla(error) {
  const code = error && error.code ? error.code : "";

  switch (code) {
    case "permission-denied":
      return "আপনার এই তথ্য অ্যাক্সেস বা পরিবর্তন করার অনুমতি নেই।";
    case "unauthenticated":
      return "আপনার সেশন শেষ হয়ে গেছে। অনুগ্রহ করে পুনরায় লগইন করুন।";
    case "unavailable":
      return "সার্ভারের সাথে সংযোগ বিচ্ছিন্ন হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।";
    case "not-found":
      return "প্রয়োজনীয় তথ্য খুঁজে পাওয়া যায়নি।";
    case "network-request-failed":
      return "নেটওয়ার্ক সমস্যার কারণে অনুরোধ সম্পন্ন করা যায়নি।";
    case "deadline-exceeded":
      return "অনুরোধটি সময়সীমা অতিক্রম করেছে। অনুগ্রহ করে আবার চেষ্টা করুন।";
    default:
      return "একটি অপ্রত্যাশিত ত্রুটি ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।";
  }
}

// ============================================================================
// 9. EVENT LISTENERS
// ============================================================================

els.showUpdateFormBtn.addEventListener("click", () => {
  renderUpdateFormView();
});

els.cancelUpdateBtn.addEventListener("click", () => {
  if (state.isSubmitting) return;
  renderExistingConfigView();
});

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (state.isSubmitting) return;

  const validated = validateTelegramForm(
    els.botTokenInput.value,
    els.chatIdInput.value
  );

  if (!validated) return;

  if (state.hasExistingConfig) {
    openConfirmModal(validated);
  } else {
    createTelegramConfig(validated);
  }
});

els.modalCancelBtn.addEventListener("click", closeConfirmModal);

els.confirmModal.addEventListener("click", (event) => {
  if (event.target === els.confirmModal) {
    closeConfirmModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !els.confirmModal.hidden) {
    closeConfirmModal();
  }
});

els.modalConfirmBtn.addEventListener("click", () => {
  if (!state.pendingUpdatePayload || state.isSubmitting) return;
  updateTelegramConfig(state.pendingUpdatePayload);
});

initStaticUI();
