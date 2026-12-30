import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Paste your free API key from https://api.imgbb.com/
const IMGBB_API_KEY = "YOUR_IMGBB_API_KEY_HERE";

const firebaseConfig = {
  apiKey: "AIzaSyCUtSRH6zG-sws3OkSKYf5FnQVv186d8n8",
  authDomain: "creative-crafts-sl.firebaseapp.com",
  projectId: "creative-crafts-sl",
  storageBucket: "creative-crafts-sl.firebasestorage.app",
  messagingSenderId: "469694110271",
  appId: "1:469694110271:web:01f92d8f25f737d450f68a",
  measurementId: "G-0YFN589WPD"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

let adminProducts = [];

const SAMPLE_CARDS = [
  {
    name: "Blush Floral Pop-Up Birthday Card",
    category: "Pop-Up Cards",
    price: 1250,
    cardSize: "A5 (5.8 x 8.3 in)",
    paperType: "300gsm Textured Pink Cardstock",
    occasion: "Birthday",
    description: "Hand-assembled 3D bouquet pop-up card with custom name banner and matching envelope.",
    imageUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=700&q=80"
  },
  {
    name: "Sunny Confetti Handmade Birthday Card",
    category: "Birthday Cards",
    price: 750,
    cardSize: "5 x 7 in",
    paperType: "Yellow & Orange Layered Card",
    occasion: "Birthday",
    description: "Cheerful layered birthday greeting card accented with hand-cut paper stars and satin ribbon.",
    imageUrl: "https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=700&q=80"
  },
  {
    name: "Rustic Kraft Wedding Keepsake Card",
    category: "Wedding & Anniversary",
    price: 950,
    cardSize: "A5",
    paperType: "Eco Brown Kraft & Cream Lace",
    occasion: "Wedding",
    description: "Elegant handmade wedding card tied with twine and custom couple initials.",
    imageUrl: "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=700&q=80"
  },
  {
    name: "Handmade Kraft Gift Tag Set (Pack of 10)",
    category: "Gift Tags & Envelopes",
    price: 600,
    cardSize: "2 x 3.5 in",
    paperType: "250gsm Brown Kraft",
    occasion: "All Occasions",
    description: "Set of 10 hand-stamped gift tags with natural jute string for birthdays and celebrations.",
    imageUrl: "https://images.unsplash.com/photo-1607344645866-009c320b63e0?auto=format&fit=crop&w=700&q=80"
  }
];

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function normalizeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return "";
  const trimmed = rawUrl.trim();
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveMatch[1])}`;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function showBanner(elId, message, isSuccess = false) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = message;
  el.classList.remove("show-error", "show-success");
  el.classList.add(isSuccess ? "show-success" : "show-error");
}

function clearBanner(elId) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = "";
  el.classList.remove("show-error", "show-success");
}

window.seedSampleProducts = async function () {
  clearBanner("product-status");
  if (!confirm("Add 4 sample greeting cards to Firestore?")) return;

  const btn = document.getElementById("seed-samples-btn");
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Adding samples...`;
  }

  try {
    for (const card of SAMPLE_CARDS) {
      await addDoc(collection(db, "products"), card);
    }
    showBanner("product-status", "4 sample greeting cards added to Firestore!", true);
    await loadAdminProducts();
  } catch (err) {
    showBanner("product-status", `Failed to add samples: ${err.message}`, false);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-wand-sparkles"></i> Load 4 Sample Cards`;
    }
  }
};

window.updateImagePreview = function (url) {
  const wrap = document.getElementById("image-preview-wrap");
  const img = document.getElementById("image-preview");
  const safe = normalizeImageUrl(url);
  if (safe && wrap && img) {
    img.src = safe;
    wrap.style.display = "block";
  } else if (wrap) {
    wrap.style.display = "none";
  }
};

window.handleLocalImageUpload = async function (event) {
  const file = event.target.files?.[0];
  const statusEl = document.getElementById("upload-status");
  const saveBtn = document.getElementById("save-prod-btn");
  if (!file) return;

  if (!IMGBB_API_KEY || IMGBB_API_KEY === "YOUR_IMGBB_API_KEY_HERE") {
    statusEl.style.color = "#b91c1c";
    statusEl.textContent = "Please paste your ImgBB API key into admin.js first.";
    return;
  }

  statusEl.style.color = "var(--secondary)";
  statusEl.textContent = "Uploading photo...";
  if (saveBtn) saveBtn.disabled = true;

  try {
    const formData = new FormData();
    formData.append("image", file);

    const res = await fetch(`https://api.imgbb.com/1/upload?key=${encodeURIComponent(IMGBB_API_KEY)}`, {
      method: "POST",
      body: formData
    });

    const data = await res.json();
    if (!res.ok || !data?.data?.url) {
      throw new Error(data?.error?.message || "Upload failed");
    }

    const uploadedUrl = data.data.url.replace(/^http:\/\//i, "https://");
    document.getElementById("prod-image").value = uploadedUrl;
    window.updateImagePreview(uploadedUrl);

    statusEl.style.color = "#065f46";
    statusEl.textContent = "Photo uploaded! Image URL filled automatically.";
  } catch (err) {
    statusEl.style.color = "#b91c1c";
    statusEl.textContent = `Upload error: ${err.message}`;
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
};

async function initAdmin() {
  await Promise.all([loadAdminProducts(), loadAdminSettings()]);
}

async function loadAdminProducts() {
  const tbody = document.getElementById("admin-products-tbody");
  try {
    const snap = await getDocs(collection(db, "products"));
    adminProducts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    if (!tbody) return;
    if (adminProducts.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center;color:var(--text-muted);">No cards yet. Add your first handmade greeting card above or click "Load 4 Sample Cards"!</td></tr>`;
      return;
    }
    tbody.innerHTML = adminProducts
      .map(
        (p) => `
        <tr>
          <td><img src="${escapeHtml(normalizeImageUrl(p.imageUrl))}" alt="${escapeHtml(p.name)}" class="admin-thumb" /></td>
          <td><strong>${escapeHtml(p.name)}</strong></td>
          <td>${escapeHtml(p.category || "")}</td>
          <td>LKR ${Number(p.price || 0).toLocaleString("en-LK")}</td>
          <td>${escapeHtml(p.cardSize || "-")} / ${escapeHtml(p.occasion || "-")}</td>
          <td>
            <div class="action-btns">
              <button type="button" class="btn-sm btn-edit" onclick="editProduct('${escapeHtml(p.id)}')">Edit</button>
              <button type="button" class="btn-sm btn-delete" onclick="deleteProduct('${escapeHtml(p.id)}')">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join("");
  } catch (err) {
    showBanner("product-status", `Failed to load products: ${err.message}`, false);
  }
}

async function loadAdminSettings() {
  try {
    const snap = await getDoc(doc(db, "settings", "storeConfig"));
    if (snap.exists()) {
      const data = snap.data();
      document.getElementById("set-store-name").value = data.storeName || "Creative Crafts SL";
      document.getElementById("set-whatsapp").value = data.whatsappNumber || "94714139082";
      document.getElementById("set-currency").value = data.currency || "LKR";
      document.getElementById("set-fb").value = data.facebookUrl || "";
      document.getElementById("set-ig").value = data.instagramUrl || "";
      document.getElementById("set-tt").value = data.tiktokUrl || "";
    }
  } catch (err) {
    showBanner("settings-status", `Failed to load settings: ${err.message}`, false);
  }
}

onAuthStateChanged(auth, async (user) => {
  const loginView = document.getElementById("admin-login-view");
  const dashView = document.getElementById("admin-dashboard-view");
  const emailEl = document.getElementById("admin-user-email");

  if (user) {
    loginView.style.display = "none";
    dashView.style.display = "block";
    if (emailEl) emailEl.textContent = user.email || "";
    await initAdmin();
  } else {
    loginView.style.display = "flex";
    dashView.style.display = "none";
  }
});

window.handleLogin = async function (event) {
  event.preventDefault();
  clearBanner("login-error");
  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-password").value;
  const btn = document.getElementById("login-submit-btn");

  btn.disabled = true;
  btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Signing in...`;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    showBanner("login-error", err.message || "Invalid email or password.", false);
  } finally {
    btn.disabled = false;
    btn.textContent = "Login to Dashboard";
  }
};

window.handlePasswordReset = async function () {
  clearBanner("login-error");
  const email = document.getElementById("admin-email").value.trim();
  if (!email) {
    showBanner("login-error", "Please enter your email address first, then click Forgot Password.", false);
    return;
  }
  try {
    await sendPasswordResetEmail(auth, email);
    showBanner("login-error", "Password reset email sent! Check your inbox.", true);
  } catch (err) {
    showBanner("login-error", err.message || "Could not send reset email.", false);
  }
};

window.togglePasswordVisibility = function () {
  const input = document.getElementById("admin-password");
  const icon = document.getElementById("toggle-pass-icon");
  const isPass = input.type === "password";
  input.type = isPass ? "text" : "password";
  icon.classList.toggle("fa-eye", !isPass);
  icon.classList.toggle("fa-eye-slash", isPass);
};

window.handleLogout = async function () {
  await signOut(auth);
};

window.switchAdminTab = function (tabName, btnEl) {
  document.querySelectorAll(".admin-tabs .pill").forEach((b) => b.classList.remove("active"));
  btnEl?.classList.add("active");
  document.querySelectorAll(".admin-panel").forEach((p) => p.classList.remove("active"));
  document.getElementById(`tab-${tabName}`)?.classList.add("active");
};

window.saveProduct = async function (event) {
  event.preventDefault();
  clearBanner("product-status");

  const id = document.getElementById("prod-id").value;
  const rawImg = document.getElementById("prod-image").value;
  const safeImg = normalizeImageUrl(rawImg);
  if (!safeImg) {
    showBanner("product-status", "Please upload a photo or enter a valid https:// / Google Drive image URL.", false);
    return;
  }

  const payload = {
    name: document.getElementById("prod-name").value.trim(),
    category: document.getElementById("prod-category").value,
    price: Number(document.getElementById("prod-price").value) || 0,
    imageUrl: safeImg,
    cardSize: document.getElementById("prod-size").value.trim(),
    paperType: document.getElementById("prod-paper").value.trim(),
    occasion: document.getElementById("prod-occasion").value.trim(),
    description: document.getElementById("prod-desc").value.trim()
  };

  try {
    if (id) {
      await updateDoc(doc(db, "products", id), payload);
      showBanner("product-status", "Greeting card updated successfully!", true);
    } else {
      await addDoc(collection(db, "products"), payload);
      showBanner("product-status", "New greeting card added!", true);
    }
    window.resetProductForm();
    await loadAdminProducts();
  } catch (err) {
    showBanner("product-status", `Save failed: ${err.message}`, false);
  }
};

window.editProduct = function (id) {
  const p = adminProducts.find((item) => item.id === id);
  if (!p) return;
  document.getElementById("prod-id").value = p.id;
  document.getElementById("prod-name").value = p.name || "";
  document.getElementById("prod-category").value = p.category || "Birthday Cards";
  document.getElementById("prod-price").value = p.price || 0;
  document.getElementById("prod-image").value = p.imageUrl || "";
  window.updateImagePreview(p.imageUrl || "");
  document.getElementById("prod-size").value = p.cardSize || "";
  document.getElementById("prod-paper").value = p.paperType || "";
  document.getElementById("prod-occasion").value = p.occasion || "";
  document.getElementById("prod-desc").value = p.description || "";
  document.getElementById("product-form-title").textContent = "Edit Greeting Card";
  window.scrollTo({ top: 0, behavior: "smooth" });
};

window.deleteProduct = async function (id) {
  if (!confirm("Delete this greeting card?")) return;
  try {
    await deleteDoc(doc(db, "products", id));
    showBanner("product-status", "Greeting card deleted.", true);
    await loadAdminProducts();
  } catch (err) {
    showBanner("product-status", `Delete failed: ${err.message}`, false);
  }
};

window.resetProductForm = function () {
  document.getElementById("product-form").reset();
  document.getElementById("prod-id").value = "";
  document.getElementById("image-preview-wrap").style.display = "none";
  document.getElementById("upload-status").textContent = "Auto-uploads to ImgBB and fills the Image URL below.";
  document.getElementById("product-form-title").textContent = "Add New Greeting Card";
};

window.saveSettings = async function (event) {
  event.preventDefault();
  clearBanner("settings-status");
  const payload = {
    storeName: document.getElementById("set-store-name").value.trim(),
    whatsappNumber: document.getElementById("set-whatsapp").value.replace(/\D/g, ""),
    currency: document.getElementById("set-currency").value.trim() || "LKR",
    facebookUrl: document.getElementById("set-fb").value.trim(),
    instagramUrl: document.getElementById("set-ig").value.trim(),
    tiktokUrl: document.getElementById("set-tt").value.trim()
  };

  try {
    await setDoc(doc(db, "settings", "storeConfig"), payload, { merge: true });
    showBanner("settings-status", "Store & WhatsApp settings saved!", true);
  } catch (err) {
    showBanner("settings-status", `Save failed: ${err.message}`, false);
  }
};