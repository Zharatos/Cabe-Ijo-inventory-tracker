const APP_CONFIG = {
    // Identitas & Storage Lokal
    appName: 'Divi & Decy Business Inventory',
    defaultStoreName: 'Cabe Ijo UMKM',
    dbStorageKey: 'BIT_DB_PROD_V1',
    sessionStorageKey: 'BIT_SESSION_PROD_V1',

    // Konfigurasi Cloud Supabase (Isi URL & Anon Key jika ingin sinkron otomatis lintas perangkat)
    supabase: {
        url: 'https://azwkktkpfcjsngzpaqcb.supabase.co',
        anonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImF6d2trdGtwZmNqc25nenBhcWNiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxNDU0ODYsImV4cCI6MjExMTcyMTQ4Nn0.FBPd7S9EiGjURC-BmUVc04mM1BUWVnCqwGgQ1zvMBRk',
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