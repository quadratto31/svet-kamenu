// =======================================================
// DOPLŇ KLÍČE ZE SVÉHO NOVÉHO SUPABASE PROJEKTU:
// =======================================================
const SUPABASE_URL = "https://ehgobvzfkvykkqjdedhn.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_PIxrOVS_o5ijW9Nh95vw0w_ChRKtBW5";

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const STATUS_MAP = {
  pending: { label: "Čeká na platbu", cls: "bg-amber-500/20 text-amber-300 border-amber-400/30" },
  paid: { label: "Zaplaceno", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30" },
  processing: { label: "Připravuje se", cls: "bg-sky-500/20 text-sky-300 border-sky-400/30" },
  shipped: { label: "Odesláno", cls: "bg-purple-500/20 text-purple-300 border-purple-400/30" },
  delivered: { label: "Doručeno", cls: "bg-teal-500/20 text-teal-300 border-teal-400/30" },
  cancelled: { label: "Zrušeno", cls: "bg-rose-500/20 text-rose-300 border-rose-400/30" },
};

const SHIPPING_MAP = {
  zasilkovna: { label: "Zásilkovna / Výdejní místo (do 15 kg)", price: 89 },
  kuryr: { label: "PPL / DPD Kurýr na adresu", price: 169 },
  paleta: { label: "Paletová přeprava (nad 50 kg / solitéry)", price: 690 },
  osobni: { label: "Osobní odběr na skladě", price: 0 },
};

function fmtPrice(n) {
  return new Intl.NumberFormat("cs-CZ").format(Math.round(n || 0)) + " Kč";
}

function showToast(msg, type = "success") {
  let box = document.getElementById("toast-box");
  if (!box) {
    box = document.createElement("div");
    box.id = "toast-box";
    box.className = "fixed bottom-5 right-5 z-[99] flex flex-col gap-2 max-w-sm";
    document.body.appendChild(box);
  }
  const el = document.createElement("div");
  el.className = `liquid-glass-strong px-4 py-3 rounded-2xl text-sm font-medium flex items-center gap-2 border ${
    type === "error" ? "border-rose-400/40 text-rose-200" : "border-emerald-400/40 text-emerald-200"
  }`;
  el.innerHTML = `<span>${type === "error" ? "⚠️" : "✨"}</span><span>${msg}</span>`;
  box.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}

// ---------- KOŠÍK ----------
function getCart() {
  try { return JSON.parse(localStorage.getItem("sk_cart") || "[]"); }
  catch { return []; }
}

function saveCart(cart) {
  localStorage.setItem("sk_cart", JSON.stringify(cart));
  renderCartUI();
}

function addToCart(product, qty = 1) {
  if (!product || product.stock <= 0) return showToast("Kámen není momentálně skladem.", "error");
  const cart = getCart();
  const idx = cart.findIndex((i) => i.id === product.id);
  if (idx >= 0) {
    cart[idx].qty = Math.min(cart[idx].qty + qty, product.stock);
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: product.price,
      image_url: product.image_url,
      weight_kg: product.weight_kg || 25,
      fraction: product.fraction || "",
      stock: product.stock,
      qty: Math.min(qty, product.stock),
    });
  }
  saveCart(cart);
  showToast(`Přidáno do košíku: ${product.name}`);
  openCartDrawer();
}

function updateCartQty(id, delta) {
  let cart = getCart();
  const item = cart.find((i) => i.id === id);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter((i) => i.id !== id);
  else if (item.qty > item.stock) item.qty = item.stock;
  saveCart(cart);
}

function removeFromCart(id) {
  saveCart(getCart().filter((i) => i.id !== id));
}

function openCartDrawer() {
  const drawer = document.getElementById("cart-drawer");
  if (drawer) drawer.classList.remove("hidden");
}

function closeCartDrawer() {
  const drawer = document.getElementById("cart-drawer");
  if (drawer) drawer.classList.add("hidden");
}

function renderCartUI() {
  const cart = getCart();
  const countEl = document.getElementById("nav-cart-count");
  const totalCount = cart.reduce((s, i) => s + i.qty, 0);
  if (countEl) countEl.textContent = totalCount;

  const listEl = document.getElementById("drawer-cart-items");
  const subEl = document.getElementById("drawer-cart-subtotal");
  const wtEl = document.getElementById("drawer-cart-weight");
  if (!listEl) return;

  if (cart.length === 0) {
    listEl.innerHTML = `<div class="text-center py-14 text-white/50 text-sm">Košík je zatím prázdný.<br>Vyberte si přírodní kameny v obchodě.</div>`;
    if (subEl) subEl.textContent = "0 Kč";
    if (wtEl) wtEl.textContent = "0 kg";
    return;
  }

  let subtotal = 0;
  let weight = 0;
  listEl.innerHTML = cart.map((item) => {
    subtotal += item.price * item.qty;
    weight += (item.weight_kg || 25) * item.qty;
    return `
      <div class="liquid-glass rounded-2xl p-3 flex gap-3 items-center">
        <img src="${item.image_url || 'https://placehold.co/120x120/111/666?text=Kamen'}" class="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0" />
        <div class="flex-1 min-w-0">
          <div class="font-semibold text-sm truncate">${item.name}</div>
          <div class="text-xs text-white/50">${item.fraction || ''} • ${fmtPrice(item.price)} / ks</div>
          <div class="flex items-center gap-2 mt-2">
            <button onclick="updateCartQty('${item.id}', -1)" class="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-xs">−</button>
            <span class="text-xs font-semibold px-1">${item.qty}</span>
            <button onclick="updateCartQty('${item.id}', 1)" class="w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-xs">+</button>
            <button onclick="removeFromCart('${item.id}')" class="ml-auto text-xs text-rose-300/80 hover:text-rose-300">Smazat</button>
          </div>
        </div>
      </div>
    `;
  }).join("");

  if (subEl) subEl.textContent = fmtPrice(subtotal);
  if (wtEl) wtEl.textContent = `${weight.toFixed(1)} kg`;
}

// ---------- SPOLEČNÁ HLAVIČKA, POZADÍ, KOŠÍK & PATIČKA ----------
async function initShell(activePage = "") {
  // Ambientní Liquid Glass pozadí
  const bg = document.createElement("div");
  bg.innerHTML = `
    <div class="mineral-canvas"></div>
    <div class="mineral-orb w-[420px] h-[420px] bg-emerald-500/20 -top-20 -left-20"></div>
    <div class="mineral-orb w-[380px] h-[380px] bg-sky-400/20 top-1/3 -right-24" style="animation-delay:-6s"></div>
    <div class="mineral-orb w-[340px] h-[340px] bg-amber-300/15 bottom-0 left-1/3" style="animation-delay:-11s"></div>
  `;
  document.body.prepend(bg);

  // Navbar
  const navHost = document.getElementById("navbar-host");
  if (navHost) {
    navHost.innerHTML = `
      <header class="sticky top-3 z-40 px-4">
        <nav class="max-w-7xl mx-auto liquid-glass-strong rounded-3xl px-4 md:px-6 py-3 flex items-center justify-between gap-4">
          <a href="index.html" class="flex items-center gap-3 group">
            <div class="w-10 h-10 rounded-2xl liquid-btn-primary flex items-center justify-center text-lg shadow-lg">🪨</div>
            <div>
              <div class="font-bold tracking-tight text-white leading-none">Svět Kamenů</div>
              <div class="text-[11px] text-emerald-300/80 tracking-widest uppercase mt-0.5">Liquid Mineral Store</div>
            </div>
          </a>

          <div class="hidden md:flex items-center gap-2 text-sm">
            <a href="index.html" class="px-4 py-2 rounded-2xl transition ${activePage === 'home' ? 'bg-white/15 text-white font-semibold' : 'text-white/75 hover:text-white hover:bg-white/10'}">Domů</a>
            <a href="obchod.html" class="px-4 py-2 rounded-2xl transition ${activePage === 'shop' ? 'bg-white/15 text-white font-semibold' : 'text-white/75 hover:text-white hover:bg-white/10'}">Katalog kamenů</a>
            <a href="index.html#kalkulacka" class="px-4 py-2 rounded-2xl text-white/75 hover:text-white hover:bg-white/10 transition">Kalkulačka m²</a>
            <a id="nav-admin-link" href="admin.html" class="hidden px-4 py-2 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-semibold hover:bg-emerald-500/30 transition">⚙️ Admin</a>
          </div>

          <div class="flex items-center gap-2">
            <a id="nav-user-link" href="ucet.html" class="liquid-btn px-3.5 py-2 rounded-2xl text-xs md:text-sm font-medium text-white">Přihlásit</a>
            <button onclick="openCartDrawer()" class="liquid-btn-primary px-4 py-2 rounded-2xl text-xs md:text-sm flex items-center gap-2">
              <span>🛒 Košík</span>
              <span id="nav-cart-count" class="bg-black/25 text-white px-2 py-0.5 rounded-full text-xs">0</span>
            </button>
          </div>
        </nav>
      </header>

      <!-- Vysouvací Liquid Glass Košík -->
      <div id="cart-drawer" class="hidden fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm">
        <div class="w-full max-w-md h-full liquid-glass-strong border-l border-white/20 p-6 flex flex-col">
          <div class="flex items-center justify-between pb-4 border-b border-white/15">
            <h3 class="text-lg font-bold">Váš košík</h3>
            <button onclick="closeCartDrawer()" class="liquid-btn w-9 h-9 rounded-xl text-sm">✕</button>
          </div>
          <div id="drawer-cart-items" class="flex-1 overflow-y-auto py-4 space-y-3"></div>
          <div class="pt-4 border-t border-white/15 space-y-3">
            <div class="flex justify-between text-xs text-white/60">
              <span>Odhadovaná hmotnost</span>
              <span id="drawer-cart-weight">0 kg</span>
            </div>
            <div class="flex justify-between text-base font-bold">
              <span>Mezisoučet</span>
              <span id="drawer-cart-subtotal" class="text-emerald-300">0 Kč</span>
            </div>
            <a href="pokladna.html" class="liquid-btn-primary w-full py-3.5 rounded-2xl text-center block text-sm">Pokračovat k pokladně →</a>
          </div>
        </div>
      </div>
    `;
  }

  // Footer
  const footerHost = document.getElementById("footer-host");
  if (footerHost) {
    footerHost.innerHTML = `
      <footer class="mt-24 border-t border-white/10 py-12 px-4">
        <div class="max-w-7xl mx-auto liquid-glass rounded-3xl p-8 grid md:grid-cols-4 gap-8 text-sm text-white/70">
          <div class="md:col-span-2">
            <div class="text-white font-bold text-lg mb-2">🪨 Svět Kamenů</div>
            <p class="max-w-md">Přírodní valouny, okrasné drtě, solitérní monolity a akvarijní kameny z prověřených evropských i světových lomů.</p>
          </div>
          <div>
            <div class="text-white font-semibold mb-3">Navigace</div>
            <ul class="space-y-2">
              <li><a href="obchod.html" class="hover:text-emerald-300">Katalog kamenů</a></li>
              <li><a href="pokladna.html" class="hover:text-emerald-300">Košík a pokladna</a></li>
              <li><a href="ucet.html" class="hover:text-emerald-300">Můj účet</a></li>
              <li><a href="admin.html" class="hover:text-emerald-300">Administrace (/admin)</a></li>
            </ul>
          </div>
          <div>
            <div class="text-white font-semibold mb-3">Podpora & Odběr</div>
            <p>Po–Pá: 8:00 – 17:00</p>
            <p class="text-emerald-300 mt-1">info@svetkamenu.cz</p>
            <p class="text-xs text-white/40 mt-4">Testovací e-shop • Supabase + Liquid Glass</p>
          </div>
        </div>
      </footer>
    `;
  }

  renderCartUI();

  // Kontrola přihlášeného uživatele a role admin
  const { data: { session } } = await sb.auth.getSession();
  const userLink = document.getElementById("nav-user-link");
  const adminLink = document.getElementById("nav-admin-link");

  if (session && session.user) {
    const { data: profile } = await sb.from("profiles").select("full_name, role").eq("id", session.user.id).maybeSingle();
    if (userLink) userLink.textContent = profile?.full_name ? `👤 ${profile.full_name.split(" ")[0]}` : "👤 Účet";
    if (profile?.role === "admin" && adminLink) adminLink.classList.remove("hidden");
  }
}
