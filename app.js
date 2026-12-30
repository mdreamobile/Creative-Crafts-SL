import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, collection, getDocs, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
const db = getFirestore(app);

let storeConfig = {
  storeName: "Creative Crafts SL",
  whatsappNumber: "94714139082",
  currency: "LKR",
  facebookUrl: "",
  instagramUrl: "",
  tiktokUrl: ""
};

let allProducts = [];
let filteredCategory = "all";
let searchQuery = "";
let cart = JSON.parse(localStorage.getItem("ccsl_cart") || "[]");

const categoryMap = {
  birthday: "Birthday Cards",
  wedding: "Wedding & Anniversary",
  popup: "Pop-Up Cards",
  gifttags: "Gift Tags & Envelopes"
};

const fallbackProducts = [
  {
    id: "sample-1",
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
    id: "sample-2",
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
    id: "sample-3",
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
    id: "sample-4",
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
  const fallback = "https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=700&q=80";
  if (!rawUrl || typeof rawUrl !== "string") return fallback;
  const trimmed = rawUrl.trim();
  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/i);
  if (driveMatch && driveMatch[1]) {
    return `https://drive.google.com/uc?export=view&id=${encodeURIComponent(driveMatch[1])}`;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" ? parsed.toString() : fallback;
  } catch {
    return fallback;
  }
}

function formatPrice(amount) {
  const num = Number(amount) || 0;
  return `${storeConfig.currency || "LKR"} ${num.toLocaleString("en-LK")}`;
}

async function loadStoreConfig() {
  try {
    const snap = await getDoc(doc(db, "settings", "storeConfig"));
    if (snap.exists()) {
      storeConfig = { ...storeConfig, ...snap.data() };
    }
    const waClean = String(storeConfig.whatsappNumber || "94714139082").replace(/\D/g, "");
    const floatBtn = document.getElementById("floating-whatsapp");
    if (floatBtn) {
      floatBtn.href = `https://wa.me/${waClean}?text=${encodeURIComponent("Hello Creative Crafts SL, I would like to inquire about handmade greeting cards.")}`;
    }
    if (storeConfig.facebookUrl) document.getElementById("social-fb").href = storeConfig.facebookUrl;
    if (storeConfig.instagramUrl) document.getElementById("social-ig").href = storeConfig.instagramUrl;
    if (storeConfig.tiktokUrl) document.getElementById("social-tt").href = storeConfig.tiktokUrl;
  } catch (err) {
    console.warn("Using default store config:", err.message);
  }
}

async function loadProducts() {
  const grid = document.getElementById("products-grid");
  try {
    const snap = await getDocs(collection(db, "products"));
    if (!snap.empty) {
      allProducts = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } else {
      allProducts = [...fallbackProducts];
    }
  } catch (err) {
    console.warn("Loading sample catalog (Firestore unavailable or empty):", err.message);
    allProducts = [...fallbackProducts];
  }
  if (grid) renderProducts();
}

function renderProducts() {
  const grid = document.getElementById("products-grid");
  if (!grid) return;

  const list = allProducts.filter((p) => {
    const matchCat = filteredCategory === "all" || p.category === filteredCategory;
    const q = searchQuery.toLowerCase();
    const matchSearch =
      !q ||
      (p.name || "").toLowerCase().includes(q) ||
      (p.description || "").toLowerCase().includes(q) ||
      (p.category || "").toLowerCase().includes(q) ||
      (p.occasion || "").toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  if (list.length === 0) {
    grid.innerHTML = `<div class="empty-state">No handmade cards found matching your filter. Try another category!</div>`;
    return;
  }

  grid.innerHTML = list
    .map((p) => {
      const safeId = escapeHtml(p.id);
      const safeName = escapeHtml(p.name);
      const safeCat = escapeHtml(p.category || "Handmade");
      const safeDesc = escapeHtml(p.description || "");
      const safeSize = p.cardSize ? `<span class="meta-pill">${escapeHtml(p.cardSize)}</span>` : "";
      const safeOccasion = p.occasion ? `<span class="meta-pill">${escapeHtml(p.occasion)}</span>` : "";
      const safeImg = escapeHtml(normalizeImageUrl(p.imageUrl));

      return `
        <article class="product-card">
          <div class="product-img-wrap" onclick="openProductModal('${safeId}')">
            <img src="${safeImg}" alt="${safeName}" loading="lazy" />
            <span class="product-badge">${safeCat}</span>
          </div>
          <div class="product-body">
            <h3 class="product-title" onclick="openProductModal('${safeId}')">${safeName}</h3>
            <p class="product-desc">${safeDesc}</p>
            <div class="product-meta-tags">${safeSize}${safeOccasion}</div>
            <div class="product-footer">
              <span class="product-price">${escapeHtml(formatPrice(p.price))}</span>
              <button type="button" class="btn-add" onclick="addToCart('${safeId}')">
                <i class="fa-solid fa-plus"></i> Add
              </button>
            </div>
          </div>
        </article>
      `;
    })
    .join("");
}

function saveCart() {
  localStorage.setItem("ccsl_cart", JSON.stringify(cart));
  renderCart();
}

function renderCart() {
  const countEl = document.getElementById("cart-count");
  const itemsEl = document.getElementById("cart-items");
  const totalEl = document.getElementById("cart-total");

  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.price * item.qty, 0);

  if (countEl) countEl.textContent = String(totalQty);
  if (totalEl) totalEl.textContent = formatPrice(totalPrice);
  if (!itemsEl) return;

  if (cart.length === 0) {
    itemsEl.innerHTML = `<div class="empty-state">Your cart is empty. Add your favorite handmade cards!</div>`;
    return;
  }

  itemsEl.innerHTML = cart
    .map(
      (item) => `
      <div class="cart-item">
        <img src="${escapeHtml(normalizeImageUrl(item.imageUrl))}" alt="${escapeHtml(item.name)}" />
        <div class="cart-item-info">
          <h4>${escapeHtml(item.name)}</h4>
          <p>${escapeHtml(formatPrice(item.price))}</p>
          <div class="cart-qty">
            <button type="button" class="qty-btn" onclick="updateCartQty('${escapeHtml(item.id)}', -1)">-</button>
            <span>${item.qty}</span>
            <button type="button" class="qty-btn" onclick="updateCartQty('${escapeHtml(item.id)}', 1)">+</button>
          </div>
        </div>
      </div>
    `
    )
    .join("");
}

window.filterByCategory = function (cat, btnEl) {
  filteredCategory = cat;
  document.querySelectorAll(".category-pills .pill").forEach((b) => b.classList.remove("active"));
  if (btnEl) {
    btnEl.classList.add("active");
  } else {
    const target = document.querySelector(`.category-pills .pill[data-category="${CSS.escape(cat)}"]`);
    if (target) target.classList.add("active");
  }
  renderProducts();
};

window.handleSearch = function (val) {
  searchQuery = val.trim();
  renderProducts();
};

window.selectShowcase = function (key) {
  const mappedCategory = categoryMap[key] || "all";
  window.filterByCategory(mappedCategory, null);
  document.getElementById("shop")?.scrollIntoView({ behavior: "smooth" });
};

window.handleShowcaseKeydown = function (event, key) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    window.selectShowcase(key);
  }
};

window.toggleMobileMenu = function () {
  const nav = document.getElementById("nav-links");
  const btn = document.getElementById("hamburger-btn");
  const isOpen = nav.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(isOpen));
};

window.toggleCart = function (open) {
  document.getElementById("cart-drawer")?.classList.toggle("open", open);
  document.getElementById("cart-overlay")?.classList.toggle("open", open);
};

window.addToCart = function (id) {
  const product = allProducts.find((p) => p.id === id);
  if (!product) return;
  const existing = cart.find((c) => c.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price) || 0,
      imageUrl: product.imageUrl || "",
      qty: 1
    });
  }
  saveCart();
  window.toggleCart(true);
};

window.updateCartQty = function (id, delta) {
  const idx = cart.findIndex((c) => c.id === id);
  if (idx === -1) return;
  cart[idx].qty += delta;
  if (cart[idx].qty <= 0) {
    cart.splice(idx, 1);
  }
  saveCart();
};

window.checkoutWhatsApp = function () {
  if (cart.length === 0) return;
  const waClean = String(storeConfig.whatsappNumber || "94714139082").replace(/\D/g, "");
  const lines = cart.map((i) => `• ${i.name} x${i.qty} — ${formatPrice(i.price * i.qty)}`);
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const message = `Hello ${storeConfig.storeName},\n\nI would like to order:\n${lines.join("\n")}\n\nTotal: ${formatPrice(total)}\n\nPlease confirm availability and delivery/pick-up details.`;
  window.open(`https://wa.me/${waClean}?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
};

window.openProductModal = function (id) {
  const p = allProducts.find((item) => item.id === id);
  if (!p) return;
  const body = document.getElementById("modal-body");
  body.innerHTML = `
    <img src="${escapeHtml(normalizeImageUrl(p.imageUrl))}" alt="${escapeHtml(p.name)}" class="modal-img" />
    <div>
      <span class="chip">${escapeHtml(p.category || "Handmade")}</span>
      <h2 id="modal-title" style="font-family:'Playfair Display',serif;color:var(--brown);margin:6px 0 10px;">${escapeHtml(p.name)}</h2>
      <p style="font-size:1.3rem;font-weight:800;color:var(--primary);margin-bottom:12px;">${escapeHtml(formatPrice(p.price))}</p>
      <p style="color:var(--text-muted);margin-bottom:16px;">${escapeHtml(p.description || "")}</p>
      <ul style="list-style:none;margin-bottom:20px;font-size:0.9rem;color:var(--brown);display:grid;gap:6px;">
        ${p.cardSize ? `<li><strong>Card Size:</strong> ${escapeHtml(p.cardSize)}</li>` : ""}
        ${p.paperType ? `<li><strong>Paper / Finish:</strong> ${escapeHtml(p.paperType)}</li>` : ""}
        ${p.occasion ? `<li><strong>Occasion:</strong> ${escapeHtml(p.occasion)}</li>` : ""}
      </ul>
      <button type="button" class="btn btn-primary btn-full" onclick="addToCart('${escapeHtml(p.id)}'); closeProductModal();">
        <i class="fa-solid fa-bag-shopping"></i> Add to Cart
      </button>
    </div>
  `;
  document.getElementById("product-modal-overlay").classList.add("open");
};

window.closeProductModal = function (event) {
  if (!event || event.target.id === "product-modal-overlay") {
    document.getElementById("product-modal-overlay").classList.remove("open");
  }
};

window.handleContactSubmit = function (event) {
  event.preventDefault();
  const name = document.getElementById("contact-name").value.trim();
  const occasion = document.getElementById("contact-occasion").value.trim();
  const msg = document.getElementById("contact-message").value.trim();
  const waClean = String(storeConfig.whatsappNumber || "94714139082").replace(/\D/g, "");
  const text = `Hello ${storeConfig.storeName},\n\nCustom Card Request:\nName: ${name}\nOccasion/Style: ${occasion}\nDetails: ${msg}`;
  window.open(`https://wa.me/${waClean}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  event.target.reset();
};

document.addEventListener("DOMContentLoaded", async () => {
  const yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();
  renderCart();
  await loadStoreConfig();
  await loadProducts();
});