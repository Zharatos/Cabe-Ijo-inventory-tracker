const APP_CONFIG = {
    // Identitas & Storage Lokal
    appName: 'Business Inventory',
    defaultStoreName: 'Cabe Ijo UMKM',
    dbStorageKey: 'BIT_DB_PROD_V1',
    sessionStorageKey: 'BIT_SESSION_PROD_V1',

    // Konfigurasi Cloud Supabase (Isi URL & Anon Key jika ingin sinkron otomatis lintas perangkat)
    supabase: {
        url: '', // Contoh: 'https://azwkktkpfcjsngzpaqcb.supabase.co'
        anonKey: '', // Tempel anon / public key dari Supabase -> Project Settings -> API
        tableName: 'inventory_workspaces',
        workspaceKey: 'cabe-ijo-inventory-tracker'
    },

    // Kategori & Akun Administrator Awal
    defaultCategories: ['Bahan Baku', 'Kemasan', 'Produk Jadi', 'Perlengkapan'],
    defaultAdmin: {
        id: 'USR-ADMIN-01',
        name: 'Administrator',
        email: 'admin@bisnisku.id',
        password: 'admin123',
        role: 'Admin',
        active: true
    }
};