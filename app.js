const DB_KEY = APP_CONFIG.dbStorageKey;
const SESSION_KEY = APP_CONFIG.sessionStorageKey;

const isCloudEnabled = Boolean(
    APP_CONFIG.supabase.url &&
    APP_CONFIG.supabase.anonKey &&
    window.supabase
);

const supabaseClient = isCloudEnabled
    ? window.supabase.createClient(APP_CONFIG.supabase.url, APP_CONFIG.supabase.anonKey)
    : null;

let cachedDB = null;

const state = {
    currentPage: 'dashboard',
    mobileMenuOpen: false,
    chartPeriod: 'daily',
    filters: {
        productSearch: '', productCategory: 'ALL', productStatus: 'ACTIVE', productSort: 'name_asc',
        stockInDate: '', stockInProduct: 'ALL', stockInSupplier: 'ALL',
        stockOutDate: '', stockOutProduct: 'ALL', stockOutType: 'ALL',
        historyDateFrom: '', historyDateTo: '', historyProduct: 'ALL', historyCategory: 'ALL', historyType: 'ALL', historySearch: '', historyPage: 1,
        reportTab: 'stock', reportDateFrom: '', reportDateTo: '', reportCardProduct: ''
    }
};

function getDefaultDB() {
    return {
        storeName: APP_CONFIG.defaultStoreName,
        users: [{ ...APP_CONFIG.defaultAdmin }],
        categories: [...APP_CONFIG.defaultCategories],
        suppliers: [],
        products: [],
        transactions: [],
        quarantine: [],
        activityLogs: []
    };
}

function loadDB() {
    if (cachedDB) return cachedDB;
    try {
        const raw = localStorage.getItem(DB_KEY);
        if (!raw) {
            const fresh = getDefaultDB();
            cachedDB = fresh;
            localStorage.setItem(DB_KEY, JSON.stringify(fresh));
            return fresh;
        }
        cachedDB = JSON.parse(raw);
        return cachedDB;
    } catch (e) {
        const fresh = getDefaultDB();
        cachedDB = fresh;
        localStorage.setItem(DB_KEY, JSON.stringify(fresh));
        return fresh;
    }
}

async function saveDB(db) {
    cachedDB = db;
    localStorage.setItem(DB_KEY, JSON.stringify(db));

    if (supabaseClient) {
        const { error } = await supabaseClient
            .from(APP_CONFIG.supabase.tableName)
            .upsert(
                {
                    workspace_key: APP_CONFIG.supabase.workspaceKey,
                    store_name: db.storeName || APP_CONFIG.defaultStoreName,
                    payload: db,
                    updated_at: new Date().toISOString()
                },
                { onConflict: 'workspace_key' }
            );

        if (error) {
            showToast('Gagal sinkron ke Supabase: ' + error.message, 'error');
        }
    }
}

async function initApp() {
    if (supabaseClient) {
        try {
            const { data, error } = await supabaseClient
                .from(APP_CONFIG.supabase.tableName)
                .select('payload')
                .eq('workspace_key', APP_CONFIG.supabase.workspaceKey)
                .single();

            if (!error && data && data.payload) {
                cachedDB = data.payload;
                localStorage.setItem(DB_KEY, JSON.stringify(cachedDB));
            } else {
                const local = loadDB();
                await saveDB(local);
            }
        } catch (err) {
            console.warn('Mode offline / fallback localStorage:', err);
        }
    }
    render();
}

function getCurrentUser() {
    try {
        const userId = localStorage.getItem(SESSION_KEY);
        if (!userId) return null;
        const db = loadDB();
        return db.users.find(u => u.id === userId && u.active) || null;
    } catch (e) {
        return null;
    }
}

function formatDateID(isoStr) {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return `${dd}/${mm}/${yyyy}`;
}

function formatDateTimeID(isoStr) {
    if (!isoStr) return '-';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${formatDateID(isoStr)} ${hh}:${min}`;
}

function todayInputDate() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatNumber(num) {
    const n = Number(num) || 0;
    return Number.isInteger(n) ? n.toLocaleString('id-ID') : n.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 3 });
}

function formatRupiah(num) {
    return 'Rp ' + (Number(num) || 0).toLocaleString('id-ID');
}

function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    const colors = type === 'error'
        ? 'bg-red-600 text-white border-red-700'
        : type === 'warning'
            ? 'bg-amber-600 text-white border-amber-700'
            : 'bg-slate-900 text-white border-slate-800';
    el.className = `pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl shadow-lg border text-sm font-medium transition-all duration-200 ${colors}`;
    el.innerHTML = `<span>${escapeHTML(message)}</span><button onclick="this.parentElement.remove()" class="text-white/80 hover:text-white font-bold">&times;</button>`;
    container.appendChild(el);
    setTimeout(() => el.remove(), 4000);
}

function openModal(title, bodyHTML) {
    const modal = document.getElementById('modal-container');
    modal.className = 'fixed inset-0 z-40 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4 overflow-y-auto';
    modal.innerHTML = `
    <div class="bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-xl overflow-hidden my-auto">
      <div class="flex items-center justify-between px-6 py-4 border-b border-slate-100">
        <h3 class="text-base font-semibold text-slate-900">${escapeHTML(title)}</h3>
        <button onclick="closeModal()" class="text-slate-400 hover:text-slate-600 text-xl leading-none">&times;</button>
      </div>
      <div class="p-6 max-h-[80vh] overflow-y-auto">${bodyHTML}</div>
    </div>`;
}

function closeModal() {
    const modal = document.getElementById('modal-container');
    modal.className = 'fixed inset-0 z-40 hidden';
    modal.innerHTML = '';
}

function toggleCategoryDropdown(forceOpen = null) {
    const menu = document.getElementById('category-dropdown-menu');
    if (!menu) return;
    const shouldOpen = forceOpen !== null ? forceOpen : menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !shouldOpen);
}

function selectCategoryOption(val) {
    const input = document.getElementById('category-input');
    if (input) {
        input.value = val;
        input.focus();
    }
    toggleCategoryDropdown(false);
}

document.addEventListener('click', function (e) {
    const wrapper = document.getElementById('category-dropdown-wrapper');
    const menu = document.getElementById('category-dropdown-menu');
    if (menu && !menu.classList.contains('hidden') && wrapper && !wrapper.contains(e.target)) {
        menu.classList.add('hidden');
    }
});

function generateTxCode(prefix, db) {
    const d = new Date();
    const stamp = `${String(d.getFullYear()).slice(-2)}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const seq = String(db.transactions.length + 1).padStart(3, '0');
    return `${prefix}-${stamp}-${seq}`;
}

function recordLedgerTransaction({ db, user, txNo, dateIso, productId, type, delta, partner = '-', reason = '-', note = '', unitCost = 0, reversedTxId = null }) {
    const product = db.products.find(p => p.id === productId);
    if (!product) throw new Error('Barang tidak ditemukan.');

    const before = Number(product.currentStock) || 0;
    const change = Number(delta) || 0;
    const after = Number((before + change).toFixed(4));

    if (after < 0) {
        throw new Error(`Stok tidak mencukupi. Tersedia: ${formatNumber(before)} ${product.unit}.`);
    }

    product.currentStock = after;
    const tx = {
        id: 'TX-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
        txNo,
        date: dateIso || new Date().toISOString(),
        productId: product.id,
        sku: product.sku,
        productName: product.name,
        category: product.category,
        unit: product.unit,
        type,
        beforeStock: before,
        delta: change,
        afterStock: after,
        partner,
        reason,
        note,
        unitCost: Number(unitCost) || 0,
        userId: user.id,
        userName: user.name,
        reversed: false,
        reversedTxId
    };
    db.transactions.unshift(tx);
    db.activityLogs.unshift({
        id: 'LOG-' + Date.now(),
        date: new Date().toISOString(),
        user: user.name,
        action: `${type} (${txNo}) - ${product.name} (${change >= 0 ? '+' : ''}${formatNumber(change)} ${product.unit})`
    });
    return tx;
}

function handleLogin(e) {
    e.preventDefault();
    const email = e.target.email.value.trim().toLowerCase();
    const password = e.target.password.value;
    const db = loadDB();
    const user = db.users.find(u => u.email.toLowerCase() === email && u.password === password);
    if (!user) {
        showToast('Email atau kata sandi salah.', 'error');
        return;
    }
    if (!user.active) {
        showToast('Akun ini sedang dinonaktifkan oleh Admin.', 'error');
        return;
    }
    localStorage.setItem(SESSION_KEY, user.id);
    showToast(`Selamat datang, ${user.name}!`);
    render();
}

function handleLogout() {
    localStorage.removeItem(SESSION_KEY);
    state.currentPage = 'dashboard';
    render();
}

function navigate(page) {
    state.currentPage = page;
    state.mobileMenuOpen = false;
    render();
}

function getStockStatusBadge(product) {
    if (!product.active) {
        return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600">Diarsipkan</span>`;
    }
    const stock = Number(product.currentStock) || 0;
    const min = Number(product.minStock) || 0;
    if (stock <= 0) {
        return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/70">Habis</span>`;
    }
    if (stock <= min) {
        return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/70">Stok Menipis</span>`;
    }
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">Aman</span>`;
}

function renderLogin(db) {
    return `
  <div class="min-h-screen flex items-center justify-center p-4 bg-slate-100">
    <div class="max-w-4xl w-full bg-white rounded-2xl shadow-lg border border-slate-200 overflow-hidden grid md:grid-cols-2">
      <div class="bg-navy-900 text-white p-8 sm:p-10 flex flex-col justify-between">
        <div>
          <div class="inline-flex items-center gap-2.5 bg-white/10 px-3.5 py-1.5 rounded-xl text-sm font-semibold mb-6">
            <span class="w-2.5 h-2.5 rounded-full bg-blue-400"></span>
            Business Inventory Tracker
          </div>
          <h1 class="text-2xl sm:text-3xl font-bold leading-tight mb-4">Kelola Stok ${escapeHTML(db.storeName)} Lebih Rapi & Akurat</h1>
          <p class="text-blue-100 text-sm leading-relaxed mb-6">
            Catat stok masuk, stok keluar, penyesuaian fisik (stock opname), retur pelanggan, hingga kartu stok dalam satu sistem terintegrasi.
          </p>
          <ul class="space-y-2.5 text-sm text-blue-100">
            <li class="flex items-center gap-2"><span class="text-blue-400 font-bold">•</span> Histori pergerakan stok transparan & anti-negatif</li>
            <li class="flex items-center gap-2"><span class="text-blue-400 font-bold">•</span> Peringatan otomatis barang stok minimum</li>
            <li class="flex items-center gap-2"><span class="text-blue-400 font-bold">•</span> Mendukung satuan desimal & ekspor CSV</li>
          </ul>
        </div>
        <div class="pt-8 mt-8 border-t border-white/10 flex items-center justify-between text-xs text-blue-200">
          <span>${isCloudEnabled ? 'Cloud Sync Aktif (Supabase)' : 'Mode Penyimpanan Lokal'}</span>
          <span>ID / Rp</span>
        </div>
      </div>

      <div class="p-8 sm:p-10 flex flex-col justify-center">
        <h2 class="text-xl font-bold text-slate-900 mb-1">Masuk ke Dashboard</h2>
        <p class="text-sm text-slate-500 mb-6">Gunakan akun Admin atau Staff yang terdaftar di sistem.</p>

        <form onsubmit="handleLogin(event)" class="space-y-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Alamat Email</label>
            <input type="email" name="email" required placeholder="admin@bisnisku.id"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1.5">Kata Sandi</label>
            <input type="password" name="password" required placeholder="••••••••"
              class="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
          </div>
          <button type="submit"
            class="w-full bg-navy-800 hover:bg-navy-900 text-white font-semibold py-2.5 rounded-xl text-sm transition shadow-xs">
            Masuk Sekarang
          </button>
        </form>

        <div class="mt-6 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
          <p class="font-semibold text-slate-700 mb-1">Login Awal Administrator:</p>
          <p>Email: <code class="font-mono text-slate-900">${escapeHTML(APP_CONFIG.defaultAdmin.email)}</code></p>
          <p>Sandi: <code class="font-mono text-slate-900">${escapeHTML(APP_CONFIG.defaultAdmin.password)}</code></p>
          <p class="text-[11px] text-slate-400 mt-1">Segera ubah kata sandi & tambah akun Staff melalui menu Pengaturan setelah masuk.</p>
        </div>
      </div>
    </div>
  </div>`;
}

function getTxBadge(type) {
    const map = {
        'Opening Balance': 'bg-slate-100 text-slate-700',
        'Stock In': 'bg-emerald-50 text-emerald-700 border border-emerald-200',
        'Stock Out': 'bg-blue-50 text-blue-700 border border-blue-200',
        'Adjustment In': 'bg-indigo-50 text-indigo-700 border border-indigo-200',
        'Adjustment Out': 'bg-amber-50 text-amber-700 border border-amber-200',
        'Customer Return': 'bg-teal-50 text-teal-700 border border-teal-200',
        'Reversal': 'bg-rose-50 text-rose-700 border border-rose-200'
    };
    return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${map[type] || 'bg-slate-100 text-slate-700'}">${escapeHTML(type)}</span>`;
}

function renderDashboard(db, user) {
    const activeProducts = db.products.filter(p => p.active);
    const totalSku = activeProducts.length;
    const totalStock = activeProducts.reduce((sum, p) => sum + (Number(p.currentStock) || 0), 0);
    const countIn = db.transactions.filter(t => t.type === 'Stock In' && !t.reversed).length;
    const countOut = db.transactions.filter(t => t.type === 'Stock Out' && !t.reversed).length;
    const lowStockItems = activeProducts.filter(p => Number(p.currentStock) <= Number(p.minStock));
    const countReturn = db.transactions.filter(t => t.type === 'Customer Return' && !t.reversed).length + db.quarantine.length;

    const recentTx = db.transactions.slice(0, 8);

    const chartBuckets = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        const key = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
        const isoPrefix = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        const inVol = db.transactions
            .filter(t => !t.reversed && (t.type === 'Stock In' || t.type === 'Opening Balance') && t.date.startsWith(isoPrefix))
            .reduce((s, t) => s + Math.abs(Number(t.delta)), 0);
        const outVol = db.transactions
            .filter(t => !t.reversed && t.type === 'Stock Out' && t.date.startsWith(isoPrefix))
            .reduce((s, t) => s + Math.abs(Number(t.delta)), 0);
        chartBuckets.push({ label: key, inVol, outVol });
    }
    const maxBar = Math.max(10, ...chartBuckets.map(b => Math.max(b.inVol, b.outVol)));

    return `
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Dashboard</h1>
        <p class="text-xs sm:text-sm text-slate-500">Tanggal hari ini: ${formatDateID(new Date().toISOString())}</p>
      </div>
      <div class="flex flex-wrap gap-2">
        ${user.role === 'Admin' ? `<button onclick="openProductModal()" class="px-3.5 py-2 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold shadow-xs">+ Tambah Barang</button>` : ''}
        <button onclick="navigate('stock-in')" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold">+ Stok Masuk</button>
        <button onclick="navigate('stock-out')" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold">- Stok Keluar</button>
        <button onclick="navigate('adjustment')" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold">Adjustment</button>
        <button onclick="navigate('return')" class="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-semibold">Customer Return</button>
      </div>
    </div>

    <div class="grid grid-cols-2 lg:grid-cols-6 gap-4">
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <p class="text-xs text-slate-500 font-medium">Total Jenis Barang</p>
        <p class="text-2xl font-bold text-slate-900 mt-1 tabular-nums">${formatNumber(totalSku)}</p>
      </div>
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <p class="text-xs text-slate-500 font-medium">Total Kuantitas Stok</p>
        <p class="text-2xl font-bold text-navy-800 mt-1 tabular-nums">${formatNumber(totalStock)}</p>
      </div>
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <p class="text-xs text-slate-500 font-medium">Transaksi Stok Masuk</p>
        <p class="text-2xl font-bold text-emerald-600 mt-1 tabular-nums">${formatNumber(countIn)}</p>
      </div>
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <p class="text-xs text-slate-500 font-medium">Transaksi Stok Keluar</p>
        <p class="text-2xl font-bold text-blue-600 mt-1 tabular-nums">${formatNumber(countOut)}</p>
      </div>
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <p class="text-xs text-slate-500 font-medium">Stok Minimum</p>
        <p class="text-2xl font-bold ${lowStockItems.length > 0 ? 'text-amber-600' : 'text-slate-900'} mt-1 tabular-nums">${formatNumber(lowStockItems.length)}</p>
      </div>
      <div class="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <p class="text-xs text-slate-500 font-medium">Customer Return</p>
        <p class="text-2xl font-bold text-teal-600 mt-1 tabular-nums">${formatNumber(countReturn)}</p>
      </div>
    </div>

    <div class="grid lg:grid-cols-3 gap-6">
      <div class="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-900">Inventory Movement Chart</h2>
            <p class="text-xs text-slate-500">Volume pergerakan stok 7 hari terakhir</p>
          </div>
          <div class="flex items-center gap-4 text-xs">
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-xs bg-emerald-500"></span> Stok Masuk</span>
            <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-xs bg-brand-600"></span> Stok Keluar</span>
          </div>
        </div>
        <div class="h-52 flex items-end justify-between gap-3 pt-6 px-2 border-b border-slate-100">
          ${chartBuckets.map(b => {
        const inH = Math.round((b.inVol / maxBar) * 140);
        const outH = Math.round((b.outVol / maxBar) * 140);
        return `
            <div class="flex-1 flex flex-col items-center gap-2">
              <div class="w-full flex items-end justify-center gap-1.5 h-36">
                <div title="Masuk: ${formatNumber(b.inVol)}" style="height: ${Math.max(4, inH)}px" class="w-3 sm:w-4 bg-emerald-500 rounded-t-md transition-all"></div>
                <div title="Keluar: ${formatNumber(b.outVol)}" style="height: ${Math.max(4, outH)}px" class="w-3 sm:w-4 bg-brand-600 rounded-t-md transition-all"></div>
              </div>
              <span class="text-[11px] text-slate-500 font-medium">${b.label}</span>
            </div>`;
    }).join('')}
        </div>
      </div>

      <div class="bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs flex flex-col">
        <div class="flex items-center justify-between mb-4">
          <div>
            <h2 class="text-base font-bold text-slate-900">Low Stock Alert <span class="ml-1 px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800">${lowStockItems.length}</span></h2>
            <p class="text-xs text-slate-500">Barang dengan stok &le; batas minimum</p>
          </div>
          <button onclick="navigate('stock-in')" class="text-xs font-semibold text-brand-600 hover:underline">Restok &rarr;</button>
        </div>
        <div class="space-y-3 overflow-y-auto max-h-56 flex-1">
          ${lowStockItems.length === 0
            ? `<div class="h-full flex flex-col items-center justify-center text-center py-8 text-xs text-slate-400">
                <p class="font-medium text-slate-500">Semua stok aman</p>
                <p class="mt-1">Belum ada barang yang menyentuh batas minimum.</p>
              </div>`
            : lowStockItems.map(item => `
              <div class="flex items-center justify-between p-3 rounded-xl bg-amber-50/60 border border-amber-200/70">
                <div>
                  <p class="text-sm font-semibold text-slate-800">${escapeHTML(item.name)}</p>
                  <p class="text-[11px] text-slate-500">SKU: ${escapeHTML(item.sku)} &bull; Min: ${formatNumber(item.minStock)} ${escapeHTML(item.unit)}</p>
                </div>
                <div class="text-right">
                  <p class="text-sm font-bold text-amber-700 tabular-nums">${formatNumber(item.currentStock)} ${escapeHTML(item.unit)}</p>
                  <button onclick="navigate('stock-in')" class="mt-1 text-[11px] font-semibold text-brand-600 hover:underline">+ Stok Masuk</button>
                </div>
              </div>`).join('')}
        </div>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h2 class="text-base font-bold text-slate-900">Recent Transactions</h2>
          <p class="text-xs text-slate-500">Aktivitas inventory terbaru yang tercatat di sistem</p>
        </div>
        <button onclick="navigate('history')" class="text-xs font-semibold text-brand-600 hover:underline">Lihat Semua Histori &rarr;</button>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50/80 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
              <th class="py-3 px-4">Tanggal & Waktu</th>
              <th class="py-3 px-4">No. Transaksi</th>
              <th class="py-3 px-4">Nama Barang</th>
              <th class="py-3 px-4">Jenis Transaksi</th>
              <th class="py-3 px-4 text-right">Jumlah</th>
              <th class="py-3 px-4">Pengguna</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${recentTx.length === 0
            ? `<tr><td colspan="6" class="py-10 text-center text-xs text-slate-400">Belum ada transaksi tercatat. Mulai dengan menambahkan barang di menu <strong>Data Barang</strong>.</td></tr>`
            : recentTx.map(t => `
                <tr class="hover:bg-slate-50/70">
                  <td class="py-3 px-4 text-xs text-slate-600 tabular-nums">${formatDateTimeID(t.date)}</td>
                  <td class="py-3 px-4 text-xs font-mono font-semibold text-brand-600">${escapeHTML(t.txNo)}</td>
                  <td class="py-3 px-4 font-medium text-slate-800">${escapeHTML(t.productName)}</td>
                  <td class="py-3 px-4">${getTxBadge(t.type)}</td>
                  <td class="py-3 px-4 text-right font-semibold tabular-nums ${t.delta > 0 ? 'text-emerald-600' : t.delta < 0 ? 'text-rose-600' : 'text-slate-600'}">
                    ${t.delta > 0 ? '+' : ''}${formatNumber(t.delta)} ${escapeHTML(t.unit)}
                  </td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(t.userName)}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function openProductDetailModal(productId) {
    const db = loadDB();
    const p = db.products.find(x => x.id === productId);
    if (!p) return;
    const prodTx = db.transactions.filter(t => t.productId === p.id).slice(0, 5);
    const qQty = db.quarantine.filter(q => q.productId === p.id).reduce((s, q) => s + (Number(q.qty) || 0), 0);

    openModal(`Detail Barang: ${p.name}`, `
    <div class="space-y-4">
      <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs">
        <div>
          <p class="text-slate-400">Kode SKU</p>
          <p class="font-mono font-bold text-slate-800 mt-0.5">${escapeHTML(p.sku)}</p>
        </div>
        <div>
          <p class="text-slate-400">Kategori</p>
          <p class="font-semibold text-slate-800 mt-0.5">${escapeHTML(p.category)}</p>
        </div>
        <div>
          <p class="text-slate-400">Status Stok</p>
          <div class="mt-0.5">${getStockStatusBadge(p)}</div>
        </div>
        <div>
          <p class="text-slate-400">Stok Tersedia</p>
          <p class="font-bold text-slate-900 mt-0.5 tabular-nums">${formatNumber(p.currentStock)} ${escapeHTML(p.unit)}</p>
        </div>
        <div>
          <p class="text-slate-400">Batas Minimum</p>
          <p class="font-semibold text-slate-800 mt-0.5 tabular-nums">${formatNumber(p.minStock)} ${escapeHTML(p.unit)}</p>
        </div>
        <div>
          <p class="text-slate-400">Harga Beli</p>
          <p class="font-semibold text-slate-800 mt-0.5 tabular-nums">${formatRupiah(p.buyPrice)}</p>
        </div>
        <div>
          <p class="text-slate-400">Supplier Utama</p>
          <p class="font-semibold text-slate-800 mt-0.5">${escapeHTML(p.supplier || '-')}</p>
        </div>
        <div>
          <p class="text-slate-400">Stok Karantina</p>
          <p class="font-semibold text-amber-700 mt-0.5 tabular-nums">${formatNumber(qQty)} ${escapeHTML(p.unit)}</p>
        </div>
        <div>
          <p class="text-slate-400">Status Katalog</p>
          <p class="font-semibold text-slate-800 mt-0.5">${p.active ? 'Aktif' : 'Diarsipkan'}</p>
        </div>
      </div>

      ${p.description ? `
      <div class="text-xs">
        <p class="font-semibold text-slate-700 mb-1">Deskripsi / Catatan:</p>
        <p class="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-slate-600">${escapeHTML(p.description)}</p>
      </div>` : ''}

      <div>
        <p class="text-xs font-bold text-slate-800 mb-2">5 Pergerakan Stok Terakhir</p>
        <div class="border border-slate-200 rounded-xl overflow-hidden">
          <table class="w-full text-left border-collapse text-xs">
            <thead>
              <tr class="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold text-slate-500 uppercase">
                <th class="py-2 px-3">Tanggal</th>
                <th class="py-2 px-3">Aktivitas</th>
                <th class="py-2 px-3 text-right">Mutasi</th>
                <th class="py-2 px-3 text-right">Saldo</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${prodTx.length === 0
            ? `<tr><td colspan="4" class="py-4 text-center text-slate-400">Belum ada riwayat transaksi untuk barang ini.</td></tr>`
            : prodTx.map(t => `
                  <tr>
                    <td class="py-2 px-3 text-slate-500">${formatDateTimeID(t.date)}</td>
                    <td class="py-2 px-3 font-medium">${escapeHTML(t.type)}</td>
                    <td class="py-2 px-3 text-right font-semibold tabular-nums ${t.delta > 0 ? 'text-emerald-600' : 'text-rose-600'}">${t.delta > 0 ? '+' : ''}${formatNumber(t.delta)}</td>
                    <td class="py-2 px-3 text-right font-bold tabular-nums">${formatNumber(t.afterStock)}</td>
                  </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold">Tutup</button>
      </div>
    </div>`);
}

function toggleArchiveProduct(productId) {
    const db = loadDB();
    const user = getCurrentUser();
    if (!user || user.role !== 'Admin') {
        showToast('Hanya Admin yang dapat mengarsipkan atau mengaktifkan barang.', 'error');
        return;
    }
    const p = db.products.find(x => x.id === productId);
    if (!p) return;
    p.active = !p.active;
    db.activityLogs.unshift({
        id: 'LOG-' + Date.now(),
        date: new Date().toISOString(),
        user: user.name,
        action: `${p.active ? 'Mengaktifkan kembali' : 'Mengarsipkan'} barang ${p.sku} - ${p.name}`
    });
    saveDB(db);
    showToast(p.active ? `Barang "${p.name}" diaktifkan kembali.` : `Barang "${p.name}" dipindahkan ke arsip.`);
    render();
}

function openProductModal(productId = null) {
    const db = loadDB();
    const user = getCurrentUser();
    if (user.role !== 'Admin') {
        showToast('Hanya Admin yang dapat mengelola master barang.', 'error');
        return;
    }
    const p = productId ? db.products.find(x => x.id === productId) : null;
    openModal(p ? 'Edit Data Barang' : 'Tambah Barang Baru', `
    <form onsubmit="saveProduct(event, '${p ? p.id : ''}')" class="space-y-4">
      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Kode Barang / SKU *</label>
          <input type="text" name="sku" required value="${p ? escapeHTML(p.sku) : ''}" placeholder="Contoh: BRG-001"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm uppercase focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Barang *</label>
          <input type="text" name="name" required value="${p ? escapeHTML(p.name) : ''}" placeholder="Nama produk/bahan"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
        </div>
      </div>
      <div class="grid sm:grid-cols-2 gap-4">
        <div id="category-dropdown-wrapper" class="relative">
          <label class="block text-xs font-semibold text-slate-700 mb-1">Kategori *</label>
          <div class="relative flex items-center">
            <input id="category-input" type="text" name="category" required value="${p ? escapeHTML(p.category) : ''}"
              placeholder="Pilih atau ketik kategori" autocomplete="off"
              onfocus="toggleCategoryDropdown(true)"
              class="w-full pl-3.5 pr-9 py-2 rounded-xl border border-slate-300 bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
            <button type="button" onclick="toggleCategoryDropdown()" tabindex="-1"
              class="absolute right-2.5 text-slate-400 hover:text-slate-600 p-1 rounded-md transition" aria-label="Buka pilihan kategori">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
          <div id="category-dropdown-menu"
            class="hidden absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-lg py-1 z-50 max-h-48 overflow-y-auto">
            ${db.categories.map(c => `
              <button type="button" onclick="selectCategoryOption('${escapeHTML(c)}')"
                class="w-full text-left px-3.5 py-2 text-sm text-slate-700 hover:bg-blue-50 hover:text-brand-700 transition">
                ${escapeHTML(c)}
              </button>`).join('')}
          </div>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Satuan *</label>
          <input type="text" name="unit" required value="${p ? escapeHTML(p.unit) : 'Pcs'}" placeholder="Pcs / Kg / Box / Liter"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
        </div>
      </div>
      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">${p ? 'Stok Saat Ini' : 'Stok Awal *'}</label>
          <input type="number" step="any" min="0" name="initialStock" ${p ? 'disabled' : 'required'} value="${p ? p.currentStock : 0}"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm ${p ? 'bg-slate-100 text-slate-500' : 'focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500'}" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Stok Minimum *</label>
          <input type="number" step="any" min="0" name="minStock" required value="${p ? p.minStock : 5}"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Harga Beli (Rp)</label>
          <input type="number" min="0" name="buyPrice" value="${p ? p.buyPrice : 0}"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
        </div>
      </div>
      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Supplier (Opsional)</label>
          <input type="text" name="supplier" value="${p ? escapeHTML(p.supplier) : ''}" placeholder="Nama supplier utama"
            class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Status</label>
          <select name="active" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500">
            <option value="true" ${!p || p.active ? 'selected' : ''}>Aktif</option>
            <option value="false" ${p && !p.active ? 'selected' : ''}>Nonaktif / Arsip</option>
          </select>
        </div>
      </div>
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Deskripsi</label>
        <textarea name="description" rows="2" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500" placeholder="Catatan spesifikasi barang">${p ? escapeHTML(p.description) : ''}</textarea>
      </div>
      <div class="flex justify-end gap-2 pt-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Batal</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold">Simpan Barang</button>
      </div>
    </form>`);
}

function saveProduct(e, productId) {
    e.preventDefault();
    const db = loadDB();
    const user = getCurrentUser();
    const f = e.target;
    const sku = f.sku.value.trim().toUpperCase();
    const name = f.name.value.trim();
    const category = f.category.value.trim() || 'Umum';
    const unit = f.unit.value.trim() || 'Pcs';
    const minStock = Number(f.minStock.value) || 0;
    const buyPrice = Number(f.buyPrice.value) || 0;
    const supplier = f.supplier.value.trim();
    const active = f.active.value === 'true';
    const description = f.description.value.trim();

    if (!db.categories.includes(category)) db.categories.push(category);

    if (productId) {
        const prod = db.products.find(x => x.id === productId);
        if (!prod) return;
        if (db.products.some(x => x.sku === sku && x.id !== productId)) {
            showToast('Kode SKU sudah digunakan barang lain.', 'error');
            return;
        }
        Object.assign(prod, { sku, name, category, unit, minStock, buyPrice, supplier, active, description });
        saveDB(db);
        closeModal();
        showToast('Data barang berhasil diperbarui.');
        render();
    } else {
        if (db.products.some(x => x.sku === sku)) {
            showToast('Kode SKU sudah terdaftar.', 'error');
            return;
        }
        const initialStock = Number(f.initialStock.value) || 0;
        const newProd = {
            id: 'PRD-' + Date.now(),
            sku, name, category, unit,
            initialStock,
            currentStock: 0,
            minStock, buyPrice, supplier, active, description
        };
        db.products.push(newProd);
        if (initialStock > 0) {
            recordLedgerTransaction({
                db, user,
                txNo: generateTxCode('OPN', db),
                dateIso: new Date().toISOString(),
                productId: newProd.id,
                type: 'Opening Balance',
                delta: initialStock,
                partner: supplier || 'Saldo Awal',
                reason: 'Stok Awal Barang Baru',
                note: 'Pencatatan saldo pembukaan',
                unitCost: buyPrice
            });
        }
        saveDB(db);
        closeModal();
        showToast('Barang baru berhasil ditambahkan.');
        render();
    }
}

function renderProducts(db, user) {
    let list = [...db.products];
    if (state.filters.productStatus === 'ACTIVE') list = list.filter(p => p.active);
    if (state.filters.productStatus === 'ARCHIVED') list = list.filter(p => !p.active);
    if (state.filters.productCategory !== 'ALL') list = list.filter(p => p.category === state.filters.productCategory);
    if (state.filters.productSearch) {
        const q = state.filters.productSearch.toLowerCase();
        list = list.filter(p => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
    }
    if (state.filters.productSort === 'stock_asc') list.sort((a, b) => a.currentStock - b.currentStock);
    else if (state.filters.productSort === 'stock_desc') list.sort((a, b) => b.currentStock - a.currentStock);
    else list.sort((a, b) => a.name.localeCompare(b.name));

    return `
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Master Data Barang</h1>
        <p class="text-xs sm:text-sm text-slate-500">Kelola katalog barang, batas stok minimum, harga beli, dan status stok</p>
      </div>
      ${user.role === 'Admin' ? `<button onclick="openProductModal()" class="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold shadow-xs">+ Tambah Barang</button>` : ''}
    </div>

    <div class="bg-white p-4 rounded-2xl border border-slate-200 grid sm:grid-cols-4 gap-3">
      <input type="text" placeholder="Cari nama barang atau kode SKU..." value="${escapeHTML(state.filters.productSearch)}"
        oninput="state.filters.productSearch = this.value; render();"
        class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
      <select onchange="state.filters.productCategory = this.value; render();" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
        <option value="ALL">Semua Kategori</option>
        ${db.categories.map(c => `<option value="${escapeHTML(c)}" ${state.filters.productCategory === c ? 'selected' : ''}>${escapeHTML(c)}</option>`).join('')}
      </select>
      <select onchange="state.filters.productStatus = this.value; render();" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
        <option value="ACTIVE" ${state.filters.productStatus === 'ACTIVE' ? 'selected' : ''}>Status: Aktif</option>
        <option value="ARCHIVED" ${state.filters.productStatus === 'ARCHIVED' ? 'selected' : ''}>Status: Arsip</option>
        <option value="ALL" ${state.filters.productStatus === 'ALL' ? 'selected' : ''}>Semua Status</option>
      </select>
      <select onchange="state.filters.productSort = this.value; render();" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
        <option value="name_asc" ${state.filters.productSort === 'name_asc' ? 'selected' : ''}>Urutkan: Nama (A-Z)</option>
        <option value="stock_asc" ${state.filters.productSort === 'stock_asc' ? 'selected' : ''}>Stok Terendah</option>
        <option value="stock_desc" ${state.filters.productSort === 'stock_desc' ? 'selected' : ''}>Stok Tertinggi</option>
      </select>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">SKU</th>
              <th class="py-3 px-4">Nama Barang</th>
              <th class="py-3 px-4">Kategori</th>
              <th class="py-3 px-4 text-right">Stok Saat Ini</th>
              <th class="py-3 px-4 text-right">Stok Min</th>
              <th class="py-3 px-4 text-right">Harga Beli</th>
              <th class="py-3 px-4">Status</th>
              <th class="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${list.length === 0
            ? `<tr><td colspan="8" class="py-12 text-center text-xs text-slate-400">Belum ada data barang sesuai filter. Klik <strong>+ Tambah Barang</strong> untuk menambahkan produk pertama.</td></tr>`
            : list.map(p => {
                const qQty = db.quarantine.filter(q => q.productId === p.id).reduce((s, q) => s + (Number(q.qty) || 0), 0);
                return `
                <tr class="hover:bg-slate-50/70">
                  <td class="py-3.5 px-4 font-mono text-xs font-semibold text-slate-700">${escapeHTML(p.sku)}</td>
                  <td class="py-3.5 px-4">
                    <p class="font-semibold text-slate-900">${escapeHTML(p.name)}</p>
                    <p class="text-[11px] text-slate-400 mt-0.5">
                      Satuan: ${escapeHTML(p.unit)}
                      ${qQty > 0 ? `<span class="text-amber-600 font-medium"> &bull; Karantina: ${formatNumber(qQty)}</span>` : ''}
                      ${p.supplier ? ` &bull; Supplier: ${escapeHTML(p.supplier)}` : ''}
                    </p>
                  </td>
                  <td class="py-3.5 px-4 text-xs text-slate-600">${escapeHTML(p.category)}</td>
                  <td class="py-3.5 px-4 text-right tabular-nums">
                    <span class="font-bold text-slate-900">${formatNumber(p.currentStock)}</span>
                    <span class="text-xs text-slate-500 ml-0.5">${escapeHTML(p.unit)}</span>
                  </td>
                  <td class="py-3.5 px-4 text-right text-xs text-slate-500 tabular-nums">${formatNumber(p.minStock)} ${escapeHTML(p.unit)}</td>
                  <td class="py-3.5 px-4 text-right text-xs text-slate-700 font-medium tabular-nums">${formatRupiah(p.buyPrice)}</td>
                  <td class="py-3.5 px-4">${getStockStatusBadge(p)}</td>
                  <td class="py-3.5 px-4 text-right">
                    <div class="inline-flex items-center justify-end gap-1.5">
                      <button type="button" onclick="openProductDetailModal('${p.id}')"
                        class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition">
                        Detail
                      </button>
                      ${user.role === 'Admin' ? `
                        <button type="button" onclick="openProductModal('${p.id}')"
                          class="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-brand-600 text-xs font-semibold transition">
                          Edit
                        </button>
                        <button type="button" onclick="toggleArchiveProduct('${p.id}')"
                          class="px-2.5 py-1 rounded-lg ${p.active ? 'bg-amber-50 hover:bg-amber-100 text-amber-700' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700'} text-xs font-semibold transition">
                          ${p.active ? 'Arsipkan' : 'Aktifkan'}
                        </button>
                      ` : ''}
                    </div>
                  </td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function handleStockIn(e) {
    e.preventDefault();
    const db = loadDB();
    const user = getCurrentUser();
    const f = e.target;
    const productId = f.productId.value;
    const qty = Number(f.qty.value);
    if (!productId || qty <= 0) {
        showToast('Pilih barang dan masukkan jumlah lebih dari 0.', 'error');
        return;
    }
    try {
        const txNo = generateTxCode('IN', db);
        recordLedgerTransaction({
            db, user, txNo,
            dateIso: f.date.value ? new Date(f.date.value + 'T' + new Date().toTimeString().slice(0, 8)).toISOString() : new Date().toISOString(),
            productId,
            type: 'Stock In',
            delta: qty,
            partner: f.supplier.value.trim() || f.source.value,
            reason: f.source.value,
            note: f.note.value.trim(),
            unitCost: Number(f.unitCost.value) || 0
        });
        saveDB(db);
        showToast(`Stok masuk ${txNo} berhasil disimpan.`);
        render();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderStockIn(db) {
    const activeProducts = db.products.filter(p => p.active);
    const historyIn = db.transactions.filter(t => t.type === 'Stock In');
    return `
  <div class="space-y-6">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Pencatatan Stok Masuk</h1>
      <p class="text-xs sm:text-sm text-slate-500">Catat penerimaan barang dari pembelian, supplier, atau hasil produksi</p>
    </div>

    <form onsubmit="handleStockIn(event)" class="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Transaksi *</label>
          <input type="date" name="date" required value="${todayInputDate()}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Sumber Barang *</label>
          <select name="source" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="Pembelian Supplier">Pembelian Supplier</option>
            <option value="Produksi Internal">Produksi Internal</option>
            <option value="Transfer Masuk">Transfer Masuk</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Supplier (Opsional)</label>
          <input type="text" name="supplier" placeholder="Contoh: CV Sumber Makmur" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
      </div>

      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Pilih Barang *</label>
          <select name="productId" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="">-- Pilih Barang --</option>
            ${activeProducts.map(p => `<option value="${p.id}">${escapeHTML(p.sku)} - ${escapeHTML(p.name)} (Stok: ${formatNumber(p.currentStock)} ${escapeHTML(p.unit)})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Jumlah Masuk *</label>
          <input type="number" step="any" min="0.001" name="qty" required placeholder="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Harga Beli / Unit (Rp)</label>
          <input type="number" min="0" name="unitCost" placeholder="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
        <input type="text" name="note" placeholder="Nomor faktur / surat jalan / keterangan tambahan" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold">Simpan Stok Masuk</button>
      </div>
    </form>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100">
        <h2 class="text-base font-bold text-slate-900">Riwayat Stok Masuk</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">Tanggal</th>
              <th class="py-3 px-4">No. Transaksi</th>
              <th class="py-3 px-4">Barang</th>
              <th class="py-3 px-4">Sumber / Supplier</th>
              <th class="py-3 px-4 text-right">Jumlah</th>
              <th class="py-3 px-4">Pengguna</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${historyIn.length === 0
            ? `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Belum ada transaksi stok masuk.</td></tr>`
            : historyIn.map(t => `
                <tr>
                  <td class="py-3 px-4 text-xs text-slate-600">${formatDateTimeID(t.date)}</td>
                  <td class="py-3 px-4 font-mono text-xs font-semibold text-brand-600">${escapeHTML(t.txNo)}</td>
                  <td class="py-3 px-4 font-medium">${escapeHTML(t.productName)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(t.partner)}</td>
                  <td class="py-3 px-4 text-right font-semibold text-emerald-600 tabular-nums">+${formatNumber(t.delta)} ${escapeHTML(t.unit)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(t.userName)}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function handleStockOut(e) {
    e.preventDefault();
    const db = loadDB();
    const user = getCurrentUser();
    const f = e.target;
    const productId = f.productId.value;
    const qty = Number(f.qty.value);
    if (!productId || qty <= 0) {
        showToast('Pilih barang dan masukkan jumlah keluar lebih dari 0.', 'error');
        return;
    }
    try {
        const txNo = generateTxCode('OUT', db);
        recordLedgerTransaction({
            db, user, txNo,
            dateIso: f.date.value ? new Date(f.date.value + 'T' + new Date().toTimeString().slice(0, 8)).toISOString() : new Date().toISOString(),
            productId,
            type: 'Stock Out',
            delta: -qty,
            partner: f.destination.value.trim() || f.outType.value,
            reason: f.outType.value,
            note: f.note.value.trim()
        });
        saveDB(db);
        showToast(`Stok keluar ${txNo} berhasil dicatat.`);
        render();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderStockOut(db) {
    const activeProducts = db.products.filter(p => p.active);
    const historyOut = db.transactions.filter(t => t.type === 'Stock Out');
    return `
  <div class="space-y-6">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Pencatatan Stok Keluar</h1>
      <p class="text-xs sm:text-sm text-slate-500">Catat pengeluaran stok untuk penjualan, distribusi, atau pemakaian operasional</p>
    </div>

    <form onsubmit="handleStockOut(event)" class="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Transaksi *</label>
          <input type="date" name="date" required value="${todayInputDate()}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Jenis Pengeluaran *</label>
          <select name="outType" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="Penjualan">Penjualan</option>
            <option value="Penggunaan Internal">Penggunaan Internal</option>
            <option value="Distribusi / Kirim Cabang">Distribusi / Kirim Cabang</option>
            <option value="Sampel / Promosi">Sampel / Promosi</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tujuan / Pelanggan</label>
          <input type="text" name="destination" placeholder="Nama pembeli / divisi tujuan" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Pilih Barang *</label>
          <select name="productId" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="">-- Pilih Barang --</option>
            ${activeProducts.map(p => `<option value="${p.id}">${escapeHTML(p.sku)} - ${escapeHTML(p.name)} (Tersedia: ${formatNumber(p.currentStock)} ${escapeHTML(p.unit)})</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Jumlah Keluar *</label>
          <input type="number" step="any" min="0.001" name="qty" required placeholder="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Keterangan / Catatan</label>
        <input type="text" name="note" placeholder="Nomor pesanan / catatan pengiriman" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold">Simpan Stok Keluar</button>
      </div>
    </form>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100">
        <h2 class="text-base font-bold text-slate-900">Riwayat Stok Keluar</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">Tanggal</th>
              <th class="py-3 px-4">No. Transaksi</th>
              <th class="py-3 px-4">Barang</th>
              <th class="py-3 px-4">Jenis / Tujuan</th>
              <th class="py-3 px-4 text-right">Jumlah</th>
              <th class="py-3 px-4">Pengguna</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${historyOut.length === 0
            ? `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Belum ada transaksi stok keluar.</td></tr>`
            : historyOut.map(t => `
                <tr>
                  <td class="py-3 px-4 text-xs text-slate-600">${formatDateTimeID(t.date)}</td>
                  <td class="py-3 px-4 font-mono text-xs font-semibold text-brand-600">${escapeHTML(t.txNo)}</td>
                  <td class="py-3 px-4 font-medium">${escapeHTML(t.productName)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(t.partner)}</td>
                  <td class="py-3 px-4 text-right font-semibold text-rose-600 tabular-nums">${formatNumber(t.delta)} ${escapeHTML(t.unit)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(t.userName)}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function updateAdjPreview() {
    const db = loadDB();
    const prodId = document.getElementById('adj-product')?.value;
    const actualInput = document.getElementById('adj-actual');
    const sysDisplay = document.getElementById('adj-system-stock');
    const diffDisplay = document.getElementById('adj-diff');
    if (!sysDisplay || !diffDisplay) return;
    const prod = db.products.find(p => p.id === prodId);
    if (!prod) {
        sysDisplay.value = '-';
        diffDisplay.value = '0';
        return;
    }
    sysDisplay.value = `${formatNumber(prod.currentStock)} ${prod.unit}`;
    if (actualInput && actualInput.value !== '') {
        const diff = Number((Number(actualInput.value) - Number(prod.currentStock)).toFixed(4));
        diffDisplay.value = `${diff > 0 ? '+' : ''}${formatNumber(diff)} ${prod.unit}`;
    } else {
        diffDisplay.value = '0';
    }
}

function handleAdjustment(e) {
    e.preventDefault();
    const db = loadDB();
    const user = getCurrentUser();
    const f = e.target;
    const productId = f.productId.value;
    const actual = Number(f.actualStock.value);
    const prod = db.products.find(p => p.id === productId);
    if (!prod || isNaN(actual) || actual < 0) {
        showToast('Pilih barang dan masukkan stok fisik aktual yang valid.', 'error');
        return;
    }
    const diff = Number((actual - Number(prod.currentStock)).toFixed(4));
    if (diff === 0) {
        showToast('Selisih stok adalah 0. Tidak ada perubahan yang perlu disimpan.', 'warning');
        return;
    }
    try {
        const txNo = generateTxCode('ADJ', db);
        recordLedgerTransaction({
            db, user, txNo,
            dateIso: f.date.value ? new Date(f.date.value + 'T' + new Date().toTimeString().slice(0, 8)).toISOString() : new Date().toISOString(),
            productId,
            type: diff > 0 ? 'Adjustment In' : 'Adjustment Out',
            delta: diff,
            partner: 'Stock Opname',
            reason: f.reason.value,
            note: f.note.value.trim()
        });
        saveDB(db);
        showToast(`Stock adjustment ${txNo} berhasil dikonfirmasi.`);
        render();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderAdjustment(db) {
    const activeProducts = db.products.filter(p => p.active);
    return `
  <div class="space-y-6">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Stock Adjustment (Penyesuaian Stok)</h1>
      <p class="text-xs sm:text-sm text-slate-500">Sesuaikan stok sistem dengan hasil perhitungan fisik di gudang/toko</p>
    </div>

    <form onsubmit="handleAdjustment(event)" class="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Adjustment *</label>
          <input type="date" name="date" required value="${todayInputDate()}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Barang *</label>
          <select id="adj-product" name="productId" required onchange="updateAdjPreview()" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="">-- Pilih Barang --</option>
            ${activeProducts.map(p => `<option value="${p.id}">${escapeHTML(p.sku)} - ${escapeHTML(p.name)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Stok Sistem</label>
          <input id="adj-system-stock" type="text" disabled value="-" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-600" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Stok Fisik Aktual *</label>
          <input id="adj-actual" type="number" step="any" min="0" name="actualStock" required oninput="updateAdjPreview()" placeholder="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Selisih Otomatis</label>
          <input id="adj-diff" type="text" disabled value="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50 text-sm font-bold text-navy-800" />
        </div>
      </div>

      <div class="grid sm:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Alasan Adjustment *</label>
          <select name="reason" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="Selisih stock opname">Selisih stock opname</option>
            <option value="Barang rusak">Barang rusak</option>
            <option value="Barang hilang">Barang hilang</option>
            <option value="Kesalahan pencatatan">Kesalahan pencatatan</option>
            <option value="Alasan lainnya">Alasan lainnya</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
          <input type="text" name="note" placeholder="Penjelasan detail penyesuaian" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold">Konfirmasi Adjustment</button>
      </div>
    </form>
  </div>`;
}

function handleReturn(e) {
    e.preventDefault();
    const db = loadDB();
    const user = getCurrentUser();
    const f = e.target;
    const productId = f.productId.value;
    const qty = Number(f.qty.value);
    const condition = f.condition.value;
    const prod = db.products.find(p => p.id === productId);
    if (!prod || qty <= 0) {
        showToast('Pilih barang dan masukkan jumlah retur yang valid.', 'error');
        return;
    }

    const txNo = generateTxCode('RET', db);
    const dateIso = f.date.value ? new Date(f.date.value + 'T' + new Date().toTimeString().slice(0, 8)).toISOString() : new Date().toISOString();

    if (condition === 'Baik') {
        recordLedgerTransaction({
            db, user, txNo, dateIso, productId,
            type: 'Customer Return',
            delta: qty,
            partner: f.customer.value.trim() || 'Pelanggan',
            reason: `Retur Baik (${f.reason.value})`,
            note: f.note.value.trim()
        });
        showToast(`Customer return ${txNo} (kondisi baik) ditambahkan kembali ke stok.`);
    } else {
        db.quarantine.unshift({
            id: 'QRN-' + Date.now(),
            txNo, date: dateIso,
            productId: prod.id,
            sku: prod.sku,
            productName: prod.name,
            unit: prod.unit,
            qty,
            condition,
            customer: f.customer.value.trim() || 'Pelanggan',
            reason: f.reason.value,
            note: f.note.value.trim(),
            userName: user.name
        });
        db.activityLogs.unshift({
            id: 'LOG-' + Date.now(),
            date: new Date().toISOString(),
            user: user.name,
            action: `Customer Return Karantina (${txNo}) - ${prod.name} (${formatNumber(qty)} ${prod.unit} - ${condition})`
        });
        showToast(`Retur ${txNo} (${condition}) dicatat ke daftar karantina tanpa menambah stok jual.`, 'warning');
    }
    saveDB(db);
    render();
}

function renderReturn(db) {
    const activeProducts = db.products.filter(p => p.active);
    return `
  <div class="space-y-6">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Customer Return (Pengembalian Pelanggan)</h1>
      <p class="text-xs sm:text-sm text-slate-500">Barang kondisi baik otomatis masuk stok tersedia; barang rusak masuk karantina</p>
    </div>

    <form onsubmit="handleReturn(event)" class="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Tanggal Pengembalian *</label>
          <input type="date" name="date" required value="${todayInputDate()}" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Pelanggan *</label>
          <input type="text" name="customer" required placeholder="Nama pelanggan" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Kondisi Barang *</label>
          <select name="condition" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="Baik">Baik dan dapat dijual kembali (+ Stok)</option>
            <option value="Rusak">Rusak (Karantina - Tidak menambah stok)</option>
            <option value="Tidak layak dijual">Tidak layak dijual (Karantina)</option>
          </select>
        </div>
      </div>

      <div class="grid sm:grid-cols-3 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Barang Dikembalikan *</label>
          <select name="productId" required class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
            <option value="">-- Pilih Barang --</option>
            ${activeProducts.map(p => `<option value="${p.id}">${escapeHTML(p.sku)} - ${escapeHTML(p.name)}</option>`).join('')}
          </select>
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Jumlah Barang *</label>
          <input type="number" step="any" min="0.001" name="qty" required placeholder="0" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Alasan Pengembalian</label>
          <input type="text" name="reason" placeholder="Contoh: Salah ukuran / kemasan penyok" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
        </div>
      </div>

      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
        <input type="text" name="note" placeholder="Referensi nomor nota penjualan / keterangan tambahan" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
      </div>

      <div class="flex justify-end">
        <button type="submit" class="px-5 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold">Simpan Customer Return</button>
      </div>
    </form>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100">
        <h2 class="text-base font-bold text-slate-900">Barang Retur dalam Status Karantina / Rusak</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">Tanggal</th>
              <th class="py-3 px-4">No. Return</th>
              <th class="py-3 px-4">Barang</th>
              <th class="py-3 px-4">Pelanggan</th>
              <th class="py-3 px-4">Kondisi</th>
              <th class="py-3 px-4 text-right">Jumlah</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${db.quarantine.length === 0
            ? `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Tidak ada barang retur dalam karantina.</td></tr>`
            : db.quarantine.map(q => `
                <tr>
                  <td class="py-3 px-4 text-xs text-slate-600">${formatDateTimeID(q.date)}</td>
                  <td class="py-3 px-4 font-mono text-xs font-semibold text-amber-700">${escapeHTML(q.txNo)}</td>
                  <td class="py-3 px-4 font-medium">${escapeHTML(q.productName)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(q.customer)}</td>
                  <td class="py-3 px-4"><span class="px-2 py-0.5 rounded-full text-xs font-medium bg-rose-50 text-rose-700">${escapeHTML(q.condition)}</span></td>
                  <td class="py-3 px-4 text-right font-semibold tabular-nums">${formatNumber(q.qty)} ${escapeHTML(q.unit)}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function reverseTransaction(txId) {
    const db = loadDB();
    const user = getCurrentUser();
    if (user.role !== 'Admin') {
        showToast('Hanya Admin yang dapat melakukan reversal transaksi.', 'error');
        return;
    }
    const tx = db.transactions.find(t => t.id === txId);
    if (!tx || tx.reversed || tx.type === 'Reversal') return;
    try {
        const revNo = generateTxCode('REV', db);
        recordLedgerTransaction({
            db, user,
            txNo: revNo,
            dateIso: new Date().toISOString(),
            productId: tx.productId,
            type: 'Reversal',
            delta: -Number(tx.delta),
            partner: tx.txNo,
            reason: `Pembatalan ${tx.txNo}`,
            note: `Reversal otomatis untuk transaksi ${tx.txNo}`,
            reversedTxId: tx.id
        });
        tx.reversed = true;
        saveDB(db);
        showToast(`Transaksi ${tx.txNo} berhasil dibatalkan melalui ${revNo}.`);
        render();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function exportHistoryCSV() {
    const db = loadDB();
    const headers = ['Tanggal', 'No Transaksi', 'SKU', 'Nama Barang', 'Jenis Aktivitas', 'Stok Sebelum', 'Perubahan', 'Stok Sesudah', 'Keterangan', 'Pengguna'];
    const rows = db.transactions.map(t => [
        formatDateTimeID(t.date), t.txNo, t.sku, t.productName, t.type, t.beforeStock, t.delta, t.afterStock, `${t.reason} ${t.note}`.trim(), t.userName
    ]);
    downloadCSV('histori-inventory.csv', headers, rows);
}

function downloadCSV(filename, headers, rows) {
    const csv = [headers, ...rows].map(r => r.map(v => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

function renderHistory(db, user) {
    let list = [...db.transactions];
    if (state.filters.historyType !== 'ALL') list = list.filter(t => t.type === state.filters.historyType);
    if (state.filters.historySearch) {
        const q = state.filters.historySearch.toLowerCase();
        list = list.filter(t => t.txNo.toLowerCase().includes(q) || t.productName.toLowerCase().includes(q) || t.sku.toLowerCase().includes(q));
    }

    return `
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Histori Inventory (Ledger)</h1>
        <p class="text-xs sm:text-sm text-slate-500">Jejak audit lengkap seluruh pergerakan stok yang tidak dapat diubah langsung</p>
      </div>
      <button onclick="exportHistoryCSV()" class="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700">Export CSV</button>
    </div>

    <div class="bg-white p-4 rounded-2xl border border-slate-200 grid sm:grid-cols-2 gap-3">
      <input type="text" placeholder="Cari nomor transaksi, SKU, atau nama barang..." value="${escapeHTML(state.filters.historySearch)}"
        oninput="state.filters.historySearch = this.value; render();"
        class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
      <select onchange="state.filters.historyType = this.value; render();" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
        <option value="ALL">Semua Jenis Aktivitas</option>
        ${['Opening Balance', 'Stock In', 'Stock Out', 'Adjustment In', 'Adjustment Out', 'Customer Return', 'Reversal'].map(tp =>
        `<option value="${tp}" ${state.filters.historyType === tp ? 'selected' : ''}>${tp}</option>`).join('')}
      </select>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">Tanggal & Waktu</th>
              <th class="py-3 px-4">No. Transaksi</th>
              <th class="py-3 px-4">Barang</th>
              <th class="py-3 px-4">Aktivitas</th>
              <th class="py-3 px-4 text-right">Sebelum</th>
              <th class="py-3 px-4 text-right">Perubahan</th>
              <th class="py-3 px-4 text-right">Sesudah</th>
              <th class="py-3 px-4">Pengguna</th>
              ${user.role === 'Admin' ? `<th class="py-3 px-4 text-right">Aksi</th>` : ''}
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${list.length === 0
            ? `<tr><td colspan="9" class="py-10 text-center text-xs text-slate-400">Belum ada catatan pergerakan stok.</td></tr>`
            : list.map(t => `
                <tr class="hover:bg-slate-50/70 ${t.reversed ? 'opacity-60' : ''}">
                  <td class="py-3 px-4 text-xs text-slate-600 tabular-nums">${formatDateTimeID(t.date)}</td>
                  <td class="py-3 px-4 font-mono text-xs font-semibold text-brand-600">${escapeHTML(t.txNo)}</td>
                  <td class="py-3 px-4">
                    <p class="font-medium text-slate-800">${escapeHTML(t.productName)}</p>
                    <p class="text-[11px] text-slate-400">${escapeHTML(t.reason)} ${t.note ? '&bull; ' + escapeHTML(t.note) : ''}</p>
                  </td>
                  <td class="py-3 px-4">${getTxBadge(t.type)}</td>
                  <td class="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">${formatNumber(t.beforeStock)}</td>
                  <td class="py-3 px-4 text-right font-semibold tabular-nums ${t.delta > 0 ? 'text-emerald-600' : 'text-rose-600'}">
                    ${t.delta > 0 ? '+' : ''}${formatNumber(t.delta)}
                  </td>
                  <td class="py-3 px-4 text-right font-bold text-slate-900 tabular-nums">${formatNumber(t.afterStock)} ${escapeHTML(t.unit)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(t.userName)}</td>
                  ${user.role === 'Admin' ? `
                  <td class="py-3 px-4 text-right">
                    ${!t.reversed && t.type !== 'Reversal'
                        ? `<button onclick="reverseTransaction('${t.id}')" class="text-xs font-semibold text-rose-600 hover:underline">Reversal</button>`
                        : `<span class="text-[11px] text-slate-400">${t.reversed ? 'Dibatalkan' : '-'}</span>`}
                  </td>` : ''}
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function exportStockReportCSV() {
    const db = loadDB();
    const headers = ['SKU', 'Nama Barang', 'Kategori', 'Satuan', 'Stok Tersedia', 'Stok Minimum', 'Status Stok'];
    const rows = db.products.map(p => [
        p.sku, p.name, p.category, p.unit, p.currentStock, p.minStock,
        Number(p.currentStock) <= 0 ? 'Habis' : Number(p.currentStock) <= Number(p.minStock) ? 'Stok Menipis' : 'Aman'
    ]);
    downloadCSV('laporan-stok.csv', headers, rows);
}

function renderReports(db) {
    const selectedProdId = state.filters.reportCardProduct || (db.products[0]?.id || '');
    const cardTx = db.transactions.filter(t => t.productId === selectedProdId).slice().reverse();

    return `
  <div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Laporan Inventory</h1>
        <p class="text-xs sm:text-sm text-slate-500">Ringkasan stok tersedia dan kartu stok per barang</p>
      </div>
      <button onclick="exportStockReportCSV()" class="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold">Export Laporan Stok (CSV)</button>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100">
        <h2 class="text-base font-bold text-slate-900">A. Stock Report (Saldo Stok Terkini)</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">SKU</th>
              <th class="py-3 px-4">Nama Barang</th>
              <th class="py-3 px-4">Kategori</th>
              <th class="py-3 px-4 text-right">Stok Tersedia</th>
              <th class="py-3 px-4 text-right">Stok Minimum</th>
              <th class="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${db.products.length === 0
            ? `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Belum ada data barang untuk dilaporkan.</td></tr>`
            : db.products.map(p => `
                <tr>
                  <td class="py-3 px-4 font-mono text-xs">${escapeHTML(p.sku)}</td>
                  <td class="py-3 px-4 font-medium">${escapeHTML(p.name)}</td>
                  <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(p.category)}</td>
                  <td class="py-3 px-4 text-right font-bold tabular-nums">${formatNumber(p.currentStock)} ${escapeHTML(p.unit)}</td>
                  <td class="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">${formatNumber(p.minStock)} ${escapeHTML(p.unit)}</td>
                  <td class="py-3 px-4">${getStockStatusBadge(p)}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 class="text-base font-bold text-slate-900">B. Kartu Stok (Inventory Card)</h2>
          <p class="text-xs text-slate-500">Mutasi kronologis per barang</p>
        </div>
        <select onchange="state.filters.reportCardProduct = this.value; render();" class="px-3.5 py-2 rounded-xl border border-slate-300 text-sm">
          ${db.products.length === 0
            ? `<option value="">Belum ada barang</option>`
            : db.products.map(p => `<option value="${p.id}" ${p.id === selectedProdId ? 'selected' : ''}>${escapeHTML(p.sku)} - ${escapeHTML(p.name)}</option>`).join('')}
        </select>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">Tanggal</th>
              <th class="py-3 px-4">No. Transaksi</th>
              <th class="py-3 px-4">Keterangan</th>
              <th class="py-3 px-4 text-right">Saldo Awal</th>
              <th class="py-3 px-4 text-right">Mutasi</th>
              <th class="py-3 px-4 text-right">Saldo Akhir</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${cardTx.length === 0
            ? `<tr><td colspan="6" class="py-8 text-center text-xs text-slate-400">Belum ada mutasi stok untuk barang ini.</td></tr>`
            : cardTx.map(t => `
                <tr>
                  <td class="py-3 px-4 text-xs text-slate-600">${formatDateTimeID(t.date)}</td>
                  <td class="py-3 px-4 font-mono text-xs font-semibold text-brand-600">${escapeHTML(t.txNo)}</td>
                  <td class="py-3 px-4 text-xs">${escapeHTML(t.type)} - ${escapeHTML(t.reason)}</td>
                  <td class="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">${formatNumber(t.beforeStock)}</td>
                  <td class="py-3 px-4 text-right font-semibold tabular-nums ${t.delta > 0 ? 'text-emerald-600' : 'text-rose-600'}">${t.delta > 0 ? '+' : ''}${formatNumber(t.delta)}</td>
                  <td class="py-3 px-4 text-right font-bold tabular-nums">${formatNumber(t.afterStock)} ${escapeHTML(t.unit)}</td>
                </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>
  </div>`;
}

function handleSaveStoreName(e) {
    e.preventDefault();
    const db = loadDB();
    db.storeName = e.target.storeName.value.trim() || APP_CONFIG.defaultStoreName;
    saveDB(db);
    showToast('Nama usaha berhasil diperbarui.');
    render();
}

function handleAddUser(e) {
    e.preventDefault();
    const db = loadDB();
    const f = e.target;
    const name = f.name.value.trim();
    const email = f.email.value.trim().toLowerCase();
    const password = f.password.value;
    const role = f.role.value;

    if (db.users.some(u => u.email.toLowerCase() === email)) {
        showToast('Email tersebut sudah terdaftar.', 'error');
        return;
    }
    db.users.push({
        id: 'USR-' + Date.now(),
        name, email, password, role,
        active: true
    });
    saveDB(db);
    f.reset();
    showToast(`Pengguna ${name} (${role}) berhasil ditambahkan.`);
    render();
}

function toggleUserActive(userId) {
    const db = loadDB();
    const current = getCurrentUser();
    if (userId === current.id) {
        showToast('Anda tidak dapat menonaktifkan akun Anda sendiri.', 'error');
        return;
    }
    const target = db.users.find(u => u.id === userId);
    if (!target) return;
    target.active = !target.active;
    saveDB(db);
    showToast(`Status akun ${target.name} diubah menjadi ${target.active ? 'Aktif' : 'Nonaktif'}.`);
    render();
}

function openDeleteUserModal(userId) {
    const db = loadDB();
    const currentUser = getCurrentUser();
    if (!currentUser || currentUser.role !== 'Admin') {
        showToast('Hanya Admin yang dapat menghapus pengguna.', 'error');
        return;
    }
    if (userId === currentUser.id) {
        showToast('Anda tidak dapat menghapus akun yang sedang digunakan.', 'error');
        return;
    }
    const target = db.users.find(u => u.id === userId);
    if (!target) return;

    const activeAdmins = db.users.filter(u => u.role === 'Admin' && u.active);
    if (target.role === 'Admin' && target.active && activeAdmins.length <= 1) {
        showToast('Minimal harus ada 1 akun Admin aktif di sistem.', 'error');
        return;
    }

    openModal('Konfirmasi Hapus Pengguna', `
    <div class="space-y-4">
      <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
        Yakin ingin menghapus akun <strong>${escapeHTML(target.name)}</strong> (${escapeHTML(target.email)} &bull; ${escapeHTML(target.role)})? Riwayat transaksi lama yang pernah dicatat akun ini tetap tersimpan.
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600">Batal</button>
        <button type="button" onclick="confirmDeleteUser('${target.id}')" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Hapus Pengguna</button>
      </div>
    </div>`);
}

function confirmDeleteUser(userId) {
    const db = loadDB();
    const currentUser = getCurrentUser();
    if (!currentUser || currentUser.role !== 'Admin' || userId === currentUser.id) return;

    const target = db.users.find(u => u.id === userId);
    if (!target) return;

    const activeAdmins = db.users.filter(u => u.role === 'Admin' && u.active);
    if (target.role === 'Admin' && target.active && activeAdmins.length <= 1) {
        showToast('Minimal harus ada 1 akun Admin aktif di sistem.', 'error');
        return;
    }

    db.users = db.users.filter(u => u.id !== userId);
    db.activityLogs.unshift({
        id: 'LOG-' + Date.now(),
        date: new Date().toISOString(),
        user: currentUser.name,
        action: `Menghapus akun pengguna ${target.name} (${target.email})`
    });
    saveDB(db);
    closeModal();
    showToast(`Pengguna ${target.name} berhasil dihapus.`);
    render();
}

function openChangePasswordModal(userId) {
    const db = loadDB();
    const target = db.users.find(u => u.id === userId);
    if (!target) return;
    openModal(`Ubah Kata Sandi: ${target.name}`, `
    <form onsubmit="submitChangePassword(event, '${target.id}')" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi Baru *</label>
        <input type="password" name="newPassword" required minlength="6" placeholder="Minimal 6 karakter"
          class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
      </div>
      <div class="flex justify-end gap-2">
        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Batal</button>
        <button type="submit" class="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold">Simpan Kata Sandi</button>
      </div>
    </form>`);
}

function submitChangePassword(e, userId) {
    e.preventDefault();
    const db = loadDB();
    const target = db.users.find(u => u.id === userId);
    if (!target) return;
    target.password = e.target.newPassword.value;
    saveDB(db);
    closeModal();
    showToast(`Kata sandi untuk ${target.name} berhasil diperbarui.`);
}

function exportFullBackupJSON() {
    const db = loadDB();
    const payload = {
        app: 'BusinessInventoryTracker',
        exportedAt: new Date().toISOString(),
        data: db
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-inventory-${todayInputDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File backup JSON berhasil diunduh.');
}

function importFullBackupJSON(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async function (e) {
        try {
            const parsed = JSON.parse(e.target.result);
            const importedDB = parsed.data ? parsed.data : parsed;

            if (!importedDB || !Array.isArray(importedDB.users) || !Array.isArray(importedDB.products)) {
                throw new Error('Format file backup tidak valid.');
            }

            await saveDB(importedDB);
            showToast('Data backup berhasil dipulihkan! Halaman dimuat ulang...');
            setTimeout(() => location.reload(), 1000);
        } catch (err) {
            showToast('Gagal memuat backup: ' + err.message, 'error');
        }
    };
    reader.readAsText(file);
}

function openResetDataModal() {
    openModal('Konfirmasi Reset Data Inventory', `
    <div class="space-y-4">
      <div class="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 leading-relaxed">
        <strong>Perhatian:</strong> Tindakan ini akan menghapus seluruh <strong>Data Barang, Transaksi Stok Masuk/Keluar, Adjustment, Retur, dan Histori</strong> secara permanen. Akun pengguna yang sudah dibuat tetap dipertahankan.
      </div>
      <form onsubmit="confirmResetData(event)" class="space-y-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Ketik <code class="font-mono text-rose-600">RESET</code> untuk konfirmasi *</label>
          <input type="text" name="confirmText" required placeholder="RESET" class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm uppercase" />
        </div>
        <div class="flex justify-end gap-2">
          <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold">Batal</button>
          <button type="submit" class="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold">Hapus & Reset Sekarang</button>
        </div>
      </form>
    </div>`);
}

function confirmResetData(e) {
    e.preventDefault();
    if (e.target.confirmText.value.trim().toUpperCase() !== 'RESET') {
        showToast('Ketik kata RESET dengan benar untuk melanjutkan.', 'error');
        return;
    }
    const db = loadDB();
    db.products = [];
    db.transactions = [];
    db.quarantine = [];
    db.suppliers = [];
    db.activityLogs = [];
    saveDB(db);
    closeModal();
    showToast('Seluruh data inventory berhasil di-reset ke kondisi bersih.');
    render();
}

function renderSettings(db, user) {
    if (user.role !== 'Admin') {
        return `
    <div class="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md mx-auto my-10">
      <h2 class="text-lg font-bold text-slate-900">Akses Terbatas</h2>
      <p class="text-xs text-slate-500 mt-1">Halaman Pengaturan & Manajemen Pengguna hanya dapat diakses oleh peran Admin.</p>
    </div>`;
    }

    return `
  <div class="space-y-6">
    <div>
      <h1 class="text-xl sm:text-2xl font-bold text-slate-900">Pengaturan & Manajemen Pengguna</h1>
      <p class="text-xs sm:text-sm text-slate-500">Atur identitas usaha, akun Admin/Staff, dan pemeliharaan data sistem</p>
    </div>

    <div class="grid lg:grid-cols-2 gap-6">
      <div class="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <h2 class="text-base font-bold text-slate-900">Profil Usaha</h2>
        <form onsubmit="handleSaveStoreName(event)" class="space-y-3">
          <div>
            <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Usaha / Toko</label>
            <input type="text" name="storeName" required value="${escapeHTML(db.storeName)}"
              class="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm" />
          </div>
          <button type="submit" class="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold">Simpan Profil</button>
        </form>
      </div>

      <div class="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <h2 class="text-base font-bold text-slate-900">Tambah Pengguna Baru (Admin / Staff)</h2>
        <form onsubmit="handleAddUser(event)" class="space-y-3">
          <div class="grid sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
              <input type="text" name="name" required placeholder="Nama operator/admin" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Peran (Role) *</label>
              <select name="role" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm">
                <option value="Staff">Staff / Operator</option>
                <option value="Admin">Admin</option>
              </select>
            </div>
          </div>
          <div class="grid sm:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Email Login *</label>
              <input type="email" name="email" required placeholder="staff@bisnisku.id" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <div>
              <label class="block text-xs font-semibold text-slate-700 mb-1">Kata Sandi *</label>
              <input type="password" name="password" required minlength="6" placeholder="Min. 6 karakter" class="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
          </div>
          <button type="submit" class="px-4 py-2 rounded-xl bg-navy-800 text-white text-xs font-semibold">+ Tambah Pengguna</button>
        </form>
      </div>
    </div>

    <div class="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div class="px-6 py-4 border-b border-slate-100">
        <h2 class="text-base font-bold text-slate-900">Daftar Akun Pengguna</h2>
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-left border-collapse">
          <thead>
            <tr class="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase">
              <th class="py-3 px-4">Nama</th>
              <th class="py-3 px-4">Email</th>
              <th class="py-3 px-4">Role</th>
              <th class="py-3 px-4">Status</th>
              <th class="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 text-sm">
            ${db.users.map(u => `
              <tr>
                <td class="py-3 px-4 font-semibold text-slate-800">${escapeHTML(u.name)}</td>
                <td class="py-3 px-4 text-xs text-slate-600">${escapeHTML(u.email)}</td>
                <td class="py-3 px-4">
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-medium ${u.role === 'Admin' ? 'bg-navy-800 text-white' : 'bg-slate-100 text-slate-700'}">${escapeHTML(u.role)}</span>
                </td>
                <td class="py-3 px-4">
                  <span class="px-2 py-0.5 rounded-full text-xs font-medium ${u.active ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}">${u.active ? 'Aktif' : 'Nonaktif'}</span>
                </td>
                <td class="py-3 px-4 text-right space-x-3">
                  <button onclick="openChangePasswordModal('${u.id}')" class="text-xs font-semibold text-brand-600 hover:underline">Ganti Sandi</button>
                  ${u.id !== user.id ? `
                    <button onclick="toggleUserActive('${u.id}')" class="text-xs font-semibold text-slate-600 hover:underline">${u.active ? 'Nonaktifkan' : 'Aktifkan'}</button>
                    <button onclick="openDeleteUserModal('${u.id}')" class="text-xs font-semibold text-rose-600 hover:underline">Hapus</button>
                  ` : ''}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-base font-bold text-slate-900">Backup & Sinkronisasi Manual (.JSON)</h2>
        <p class="text-xs text-slate-500 mt-0.5">Ekspor seluruh akun, barang, dan transaksi dari perangkat ini untuk dipulihkan ke HP/PC lain.</p>
      </div>
      <div class="flex flex-wrap gap-2 shrink-0">
        <button type="button" onclick="exportFullBackupJSON()" class="px-4 py-2.5 rounded-xl bg-navy-800 hover:bg-navy-900 text-white text-xs font-semibold">
          Export Backup (.json)
        </button>
        <label class="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold cursor-pointer">
          Import Backup
          <input type="file" accept=".json" onchange="importFullBackupJSON(event)" class="hidden" />
        </label>
      </div>
    </div>

    <div class="bg-white p-6 rounded-2xl border border-rose-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-base font-bold text-rose-700">Zona Reset Data</h2>
        <p class="text-xs text-slate-500 mt-0.5">Kosongkan seluruh barang dan riwayat transaksi untuk memulai pencatatan baru dari nol.</p>
      </div>
      <button onclick="openResetDataModal()" class="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shrink-0">Reset Data Inventory</button>
    </div>
  </div>`;
}

function renderAppShell(db, user) {
    const lowOrEmptyCount = db.products.filter(p => p.active && Number(p.currentStock) <= Number(p.minStock)).length;
    const navItems = [
        { id: 'dashboard', label: 'Dashboard' },
        { id: 'products', label: 'Data Barang', badge: lowOrEmptyCount },
        { id: 'stock-in', label: 'Stok Masuk' },
        { id: 'stock-out', label: 'Stok Keluar' },
        { id: 'adjustment', label: 'Stock Adjustment' },
        { id: 'return', label: 'Customer Return' },
        { id: 'history', label: 'Histori Inventory' },
        { id: 'reports', label: 'Laporan' },
        { id: 'settings', label: 'Pengaturan' }
    ];

    let content = '';
    if (state.currentPage === 'dashboard') content = renderDashboard(db, user);
    else if (state.currentPage === 'products') content = renderProducts(db, user);
    else if (state.currentPage === 'stock-in') content = renderStockIn(db);
    else if (state.currentPage === 'stock-out') content = renderStockOut(db);
    else if (state.currentPage === 'adjustment') content = renderAdjustment(db);
    else if (state.currentPage === 'return') content = renderReturn(db);
    else if (state.currentPage === 'history') content = renderHistory(db, user);
    else if (state.currentPage === 'reports') content = renderReports(db);
    else if (state.currentPage === 'settings') content = renderSettings(db, user);

    return `
  <div class="min-h-screen flex flex-col lg:flex-row">
    <aside class="lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 shrink-0 flex flex-col justify-between">
      <div>
        <div class="p-5 border-b border-slate-100 flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-navy-800 text-white flex items-center justify-center font-bold text-sm">BI</div>
            <div>
              <p class="text-sm font-bold text-slate-900 leading-tight">${escapeHTML(APP_CONFIG.appName)}</p>
              <p class="text-[11px] text-slate-500">${escapeHTML(db.storeName)}</p>
            </div>
          </div>
          <button onclick="state.mobileMenuOpen = !state.mobileMenuOpen; render();" class="lg:hidden px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold">Menu</button>
        </div>
        <nav class="${state.mobileMenuOpen ? 'block' : 'hidden'} lg:block p-3 space-y-1">
          ${navItems.map(item => `
            <button onclick="navigate('${item.id}')"
              class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition ${state.currentPage === item.id
            ? 'bg-navy-800 text-white shadow-2xs'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
        }">
              <span>${item.label}</span>
              ${item.badge > 0 ? `<span class="px-2 py-0.5 text-[11px] font-bold rounded-full bg-amber-400 text-slate-900">${item.badge}</span>` : ''}
            </button>`).join('')}
        </nav>
      </div>

      <div class="${state.mobileMenuOpen ? 'block' : 'hidden'} lg:block p-4 border-t border-slate-100 space-y-2">
        <div class="flex items-center gap-1.5 text-[11px] font-medium ${isCloudEnabled ? 'text-emerald-600' : 'text-slate-400'}">
          <span class="w-2 h-2 rounded-full ${isCloudEnabled ? 'bg-emerald-500' : 'bg-slate-300'}"></span>
          <span>${isCloudEnabled ? 'Cloud Sync Aktif' : 'Penyimpanan Lokal'}</span>
        </div>
        <div class="flex items-center justify-between">
          <div>
            <p class="text-xs font-bold text-slate-800">${escapeHTML(user.name)}</p>
            <p class="text-[11px] text-slate-500">${escapeHTML(user.role)}</p>
          </div>
          <button onclick="handleLogout()" class="text-xs font-semibold text-rose-600 hover:underline">Keluar</button>
        </div>
      </div>
    </aside>

    <main class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
      ${content}
    </main>
  </div>`;
}

function render() {
    const db = loadDB();
    const user = getCurrentUser();
    const app = document.getElementById('app');
    app.innerHTML = user ? renderAppShell(db, user) : renderLogin(db);
}

initApp();