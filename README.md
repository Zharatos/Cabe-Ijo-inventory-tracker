# 📦 Cabe Ijo Inventory Tracker

Sistem Manajemen Inventaris & Kontrol Stok berbasis web yang dirancang ringan, cepat, dan mudah digunakan untuk operasional UMKM (**Cabe Ijo UMKM**). Aplikasi ini membantu memantau ketersediaan bahan baku, mencatat mutasi keluar-masuk barang secara transparan, serta mencegah selisih stok fisik.

🌐 **Live Demo:** [cabe-ijo-inventory-tracker-v1.vercel.app](https://cabe-ijo-inventory-tracker-v1.vercel.app)

---

## ✨ Fitur Utama

- **📊 Dashboard Real-Time & Grafik Pergerakan:** Ringkasan total jenis barang (SKU), total kuantitas stok, transaksi masuk/keluar, grafik volume 7 hari terakhir, serta notifikasi otomatis **Low Stock Alert**.
- **🗂️ Master Data Barang & Status Stok Otomatis:**
  - Indikator status dinamis: **Aman** (Hijau), **Stok Menipis** (Kuning), **Habis** (Merah), dan **Diarsipkan**.
  - Mendukung satuan desimal (Kg, Liter, Pcs, Box) dan *custom combobox* kategori.
  - Aksi cepat untuk melihat **Detail & Riwayat Mutasi Barang**, **Edit**, serta **Arsipkan / Aktifkan**.
- **📥 Stok Masuk & 📤 Stok Keluar:** Pencatatan penerimaan supplier/produksi dan pengeluaran penjualan/operasional dengan validasi anti-stok negatif.
- **⚖️ Stock Adjustment (Stock Opname):** Perhitungan selisih otomatis antara stok sistem dan stok fisik aktual di lapangan.
- **🔄 Customer Return & Karantina:** Retur kondisi baik otomatis menambah stok jual, sedangkan barang rusak dicatat terpisah ke daftar karantina.
- **🧾 Histori Inventory (Ledger) & Reversal:** Jejak audit lengkap setiap perubahan stok dengan fitur pembatalan (*Reversal*) oleh Admin serta ekspor laporan ke **CSV**.
- **👥 Manajemen Pengguna (Role-Based):** Pembagian hak akses antara **Admin** dan **Staff / Operator**.
- **☁️ Penyimpanan Lokal & Kesiapan Cloud Sync:** Mendukung **Export/Import Backup (.JSON)** serta integrasi **Supabase** untuk sinkronisasi otomatis lintas perangkat.

---

## 🛠️ Teknologi yang Digunakan

- **Frontend:** HTML5, Vanilla JavaScript (ES6+), CSS3
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) & Google Fonts (`Inter`)
- **Database & Cloud Sync (Opsional):** [Supabase](https://supabase.com/) (PostgreSQL + JSONB Workspace Sync)
- **Hosting & Deployment:** [Vercel](https://vercel.com/) (Terintegrasi langsung dengan GitHub)

---

## 📁 Struktur Proyek

Proyek ini disusun secara modular tanpa memerlukan proses *build* yang rumit agar mudah dikelola dan dikembangkan:

```text
Cabe-Ijo-inventory-tracker/
├── index.html      # Kerangka utama halaman & konfigurasi tema Tailwind
├── styles.css      # Variabel warna & gaya tampilan kustom
├── config.js       # Konfigurasi identitas toko, kategori awal, & kredensial Supabase
├── app.js          # Logika inti aplikasi (Dashboard, Stok, Laporan, Auth, Sync)
└── README.md       # Dokumentasi proyek