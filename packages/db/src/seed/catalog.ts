// Fictional businesses, people and suppliers. Supplier phone numbers use the
// +62 800 range, which is not a mobile prefix, so a wa.me link from the demo
// cannot reach a real person.

export interface SupplierSpec {
  key: string;
  name: string;
  contactName: string;
  phone: string;
  leadTimeDays: number;
  orderDays: string[];
}

export interface ProductSpec {
  key: string;
  name: string;
  sku: string;
  category: string;
  baseUnit: string;
  sellPrice: number;
  cost: number;
  supplier: string;
  /** Average units out per weekday. */
  demand: number;
  /** Saturday and Sunday multiplier. */
  weekend?: number;
  /** Demand granularity: 1 for pieces, 0.1 for kg or litres. */
  step?: number;
  orderUnit?: { unit: string; factor: number };
  /** Days from receipt to expiry; products with it are tracked by batch. */
  shelfLife?: number;
  safetyDays?: number;
  /** Owner stops reordering this many days before the demo date. */
  forgetDays?: number;
  /** Variance found at each of the two stocktakes. */
  stocktakeVariance?: [number, number];
  /** One-off receipt to stage an expiry situation. */
  extraBatch?: { receivedDaysAgo: number; expiresInDays: number; qty: number };
}

export interface TenantSpec {
  key: string;
  name: string;
  slug: string;
  businessType: "grocery" | "cafe" | "pharmacy";
  accentColor: string;
  issueReason: "sale" | "usage";
  warehouses: { code: string; name: string }[];
  categories: string[];
  suppliers: SupplierSpec[];
  products: ProductSpec[];
  members: { user: string; role: "owner" | "manager" | "warehouse_staff" | "viewer" }[];
  /** Days before the demo date when stocktakes were approved. */
  stocktakeDaysAgo: [number, number];
}

export const users = [
  { key: "hendra", name: "Hendra Wijaya", email: "hendra@inventa.test" },
  { key: "dimas", name: "Dimas Prasetyo", email: "dimas@inventa.test" },
  { key: "yusuf", name: "Yusuf Hakim", email: "yusuf@inventa.test" },
  { key: "rina", name: "Rina Anggraini", email: "rina@inventa.test" },
  { key: "sari", name: "apt. Sari Kusumawati", email: "sari@inventa.test" },
  { key: "bayu", name: "Bayu Saputra", email: "bayu@inventa.test" },
] as const;

export const tenants: TenantSpec[] = [
  {
    key: "toko",
    name: "Toko Sumber Rejeki",
    slug: "sumber-rejeki",
    businessType: "grocery",
    accentColor: "#0F766E",
    issueReason: "sale",
    warehouses: [{ code: "TOKO", name: "Toko" }],
    categories: ["Sembako", "Makanan instan", "Minuman", "Susu dan olahan", "Kebersihan", "Roti"],
    members: [
      { user: "hendra", role: "owner" },
      { user: "dimas", role: "manager" },
      { user: "yusuf", role: "viewer" },
    ],
    stocktakeDaysAgo: [36, 8],
    suppliers: [
      { key: "pangan", name: "CV Sumber Pangan", contactName: "Bu Lina", phone: "+628000000101", leadTimeDays: 3, orderDays: ["mon", "thu"] },
      { key: "makmur", name: "UD Makmur Jaya", contactName: "Koh Ahan", phone: "+628000000102", leadTimeDays: 2, orderDays: ["tue", "fri"] },
      { key: "barokah", name: "Grosir Barokah", contactName: "Pak Udin", phone: "+628000000103", leadTimeDays: 1, orderDays: [] },
      { key: "roti", name: "Roti Pagi Bakery", contactName: "Mas Fajar", phone: "+628000000104", leadTimeDays: 1, orderDays: [] },
    ],
    products: [
      { key: "mie", name: "Mi Goreng Spesial 85 g", sku: "MIE-GRG-85", category: "Makanan instan", baseUnit: "pcs", sellPrice: 3_500, cost: 2_950, supplier: "pangan", demand: 14, weekend: 1.3, orderUnit: { unit: "dus", factor: 40 }, forgetDays: 9 },
      { key: "beras", name: "Beras Pandan Wangi 5 kg", sku: "BRS-PW-5", category: "Sembako", baseUnit: "sak", sellPrice: 78_000, cost: 71_000, supplier: "makmur", demand: 2.2, forgetDays: 7 },
      { key: "minyak", name: "Minyak Goreng 2 L", sku: "MYK-2L", category: "Sembako", baseUnit: "pcs", sellPrice: 38_500, cost: 34_800, supplier: "makmur", demand: 3.5, orderUnit: { unit: "dus", factor: 6 }, forgetDays: 8 },
      { key: "gula", name: "Gula Pasir 1 kg", sku: "GLA-1K", category: "Sembako", baseUnit: "pcs", sellPrice: 18_500, cost: 16_700, supplier: "makmur", demand: 4, orderUnit: { unit: "bal", factor: 20 } },
      { key: "telur", name: "Telur Ayam 1 kg", sku: "TLR-1K", category: "Sembako", baseUnit: "kg", sellPrice: 30_000, cost: 27_000, supplier: "barokah", demand: 5, weekend: 1.2, shelfLife: 21 },
      { key: "kecap", name: "Kecap Manis 520 ml", sku: "KCP-520", category: "Sembako", baseUnit: "pcs", sellPrice: 23_000, cost: 20_500, supplier: "pangan", demand: 1.6, orderUnit: { unit: "dus", factor: 12 }, forgetDays: 12 },
      { key: "terigu", name: "Tepung Terigu 1 kg", sku: "TRG-1K", category: "Sembako", baseUnit: "pcs", sellPrice: 13_500, cost: 11_900, supplier: "pangan", demand: 2, orderUnit: { unit: "bal", factor: 10 } },
      { key: "garam", name: "Garam Beryodium 250 g", sku: "GRM-250", category: "Sembako", baseUnit: "pcs", sellPrice: 3_000, cost: 2_300, supplier: "pangan", demand: 1.2, orderUnit: { unit: "dus", factor: 50 } },
      { key: "teh", name: "Teh Celup isi 25", sku: "TEH-25", category: "Minuman", baseUnit: "pcs", sellPrice: 7_500, cost: 6_300, supplier: "pangan", demand: 2.4, orderUnit: { unit: "dus", factor: 24 } },
      { key: "kopi", name: "Kopi Bubuk 165 g", sku: "KPI-165", category: "Minuman", baseUnit: "pcs", sellPrice: 14_000, cost: 12_000, supplier: "pangan", demand: 2, orderUnit: { unit: "dus", factor: 24 } },
      { key: "air", name: "Air Mineral 600 ml", sku: "AIR-600", category: "Minuman", baseUnit: "botol", sellPrice: 4_000, cost: 2_900, supplier: "barokah", demand: 22, weekend: 1.5, orderUnit: { unit: "dus", factor: 24 }, forgetDays: 4 },
      { key: "skm", name: "Susu Kental Manis 370 g", sku: "SKM-370", category: "Susu dan olahan", baseUnit: "kaleng", sellPrice: 12_500, cost: 11_000, supplier: "pangan", demand: 2.5, orderUnit: { unit: "dus", factor: 48 }, shelfLife: 240 },
      { key: "uht", name: "Susu UHT Full Cream 1 L", sku: "UHT-1L", category: "Susu dan olahan", baseUnit: "kotak", sellPrice: 19_500, cost: 17_000, supplier: "pangan", demand: 2.5, orderUnit: { unit: "dus", factor: 12 }, shelfLife: 120, extraBatch: { receivedDaysAgo: 6, expiresInDays: 4, qty: 36 } },
      { key: "margarin", name: "Margarin 200 g", sku: "MRG-200", category: "Susu dan olahan", baseUnit: "pcs", sellPrice: 8_500, cost: 7_200, supplier: "pangan", demand: 1.2, orderUnit: { unit: "dus", factor: 48 }, shelfLife: 150 },
      { key: "sarden", name: "Sarden Kaleng 155 g", sku: "SRD-155", category: "Makanan instan", baseUnit: "kaleng", sellPrice: 11_000, cost: 9_400, supplier: "pangan", demand: 1.3, orderUnit: { unit: "dus", factor: 50 }, shelfLife: 700 },
      { key: "biskuit", name: "Biskuit Kelapa 300 g", sku: "BSK-300", category: "Makanan instan", baseUnit: "pcs", sellPrice: 9_500, cost: 8_000, supplier: "pangan", demand: 2.2, weekend: 1.4, orderUnit: { unit: "dus", factor: 24 } },
      { key: "sambal", name: "Saus Sambal 340 ml", sku: "SMB-340", category: "Sembako", baseUnit: "pcs", sellPrice: 11_500, cost: 9_800, supplier: "pangan", demand: 1.5, orderUnit: { unit: "dus", factor: 24 } },
      { key: "roti", name: "Roti Tawar Kupas", sku: "RTI-TWR", category: "Roti", baseUnit: "bungkus", sellPrice: 17_000, cost: 14_000, supplier: "roti", demand: 4, weekend: 1.3, shelfLife: 5, safetyDays: 1 },
      { key: "sabun", name: "Sabun Mandi Batang 85 g", sku: "SBN-85", category: "Kebersihan", baseUnit: "pcs", sellPrice: 4_500, cost: 3_600, supplier: "makmur", demand: 3, orderUnit: { unit: "dus", factor: 48 }, stocktakeVariance: [-3, -2] },
      { key: "deterjen", name: "Deterjen Bubuk 800 g", sku: "DTJ-800", category: "Kebersihan", baseUnit: "pcs", sellPrice: 24_000, cost: 21_000, supplier: "makmur", demand: 1.5, orderUnit: { unit: "dus", factor: 12 } },
      { key: "odol", name: "Pasta Gigi 190 g", sku: "PSG-190", category: "Kebersihan", baseUnit: "pcs", sellPrice: 15_000, cost: 12_800, supplier: "makmur", demand: 1.1, orderUnit: { unit: "dus", factor: 36 }, stocktakeVariance: [0, -1] },
      { key: "tisu", name: "Tisu Wajah 250 lembar", sku: "TSU-250", category: "Kebersihan", baseUnit: "pcs", sellPrice: 13_000, cost: 11_000, supplier: "makmur", demand: 1.4, orderUnit: { unit: "dus", factor: 24 } },
    ],
  },
  {
    key: "kafe",
    name: "Kafe Teduh",
    slug: "kafe-teduh",
    businessType: "cafe",
    accentColor: "#9A5B2E",
    issueReason: "usage",
    warehouses: [{ code: "DPR", name: "Dapur" }],
    categories: ["Kopi dan teh", "Susu dan krim", "Sirup dan pemanis", "Kemasan", "Kue", "Es dan air"],
    members: [
      { user: "hendra", role: "owner" },
      { user: "rina", role: "warehouse_staff" },
    ],
    stocktakeDaysAgo: [31, 3],
    suppliers: [
      { key: "roastery", name: "Roastery Kopi Nusantara", contactName: "Mas Bima", phone: "+628000000201", leadTimeDays: 4, orderDays: ["mon"] },
      { key: "lembang", name: "Susu Lembang Segar", contactName: "Pak Asep", phone: "+628000000202", leadTimeDays: 1, orderDays: [] },
      { key: "sarirasa", name: "Sari Rasa Bahan Kue", contactName: "Bu Mega", phone: "+628000000203", leadTimeDays: 2, orderDays: [] },
      { key: "kemasan", name: "Kemasan Jaya", contactName: "Koh Willy", phone: "+628000000204", leadTimeDays: 3, orderDays: ["wed"] },
      { key: "rotibeku", name: "Dapur Roti Beku", contactName: "Mbak Tari", phone: "+628000000205", leadTimeDays: 2, orderDays: [] },
      { key: "es", name: "Es Kristal Pak Min", contactName: "Pak Min", phone: "+628000000206", leadTimeDays: 1, orderDays: [] },
    ],
    // Sell price for ingredients is the menu revenue one unit makes possible,
    // so a stockout shows the sales it costs.
    products: [
      { key: "arabika", name: "Biji Kopi Arabika Gayo", sku: "KPI-ARB-GY", category: "Kopi dan teh", baseUnit: "kg", sellPrice: 1_540_000, cost: 260_000, supplier: "roastery", demand: 1.1, weekend: 1.6, step: 0.1, shelfLife: 60, forgetDays: 16 },
      { key: "robusta", name: "Biji Kopi Robusta Temanggung", sku: "KPI-RBS-TM", category: "Kopi dan teh", baseUnit: "kg", sellPrice: 1_100_000, cost: 150_000, supplier: "roastery", demand: 0.7, weekend: 1.5, step: 0.1, shelfLife: 60 },
      { key: "teh", name: "Teh Hitam Daun", sku: "TEH-HTM", category: "Kopi dan teh", baseUnit: "kg", sellPrice: 1_200_000, cost: 160_000, supplier: "sarirasa", demand: 0.15, step: 0.05 },
      { key: "matcha", name: "Matcha Bubuk", sku: "MTC-BBK", category: "Kopi dan teh", baseUnit: "kg", sellPrice: 1_800_000, cost: 520_000, supplier: "sarirasa", demand: 0.12, weekend: 1.5, step: 0.02 },
      { key: "susu", name: "Susu Segar Full Cream", sku: "SSU-SGR", category: "Susu dan krim", baseUnit: "L", sellPrice: 75_000, cost: 21_000, supplier: "lembang", demand: 9, weekend: 1.6, shelfLife: 6, safetyDays: 1, forgetDays: 2 },
      { key: "krim", name: "Whipping Cream 1 L", sku: "WHP-1L", category: "Susu dan krim", baseUnit: "L", sellPrice: 180_000, cost: 95_000, supplier: "lembang", demand: 0.6, step: 0.1, shelfLife: 30, extraBatch: { receivedDaysAgo: 2, expiresInDays: 3, qty: 6 } },
      { key: "aren", name: "Gula Aren Cair", sku: "GLA-ARN", category: "Sirup dan pemanis", baseUnit: "L", sellPrice: 260_000, cost: 48_000, supplier: "sarirasa", demand: 1.4, weekend: 1.6, step: 0.1 },
      { key: "vanila", name: "Sirup Vanila 750 ml", sku: "SRP-VNL", category: "Sirup dan pemanis", baseUnit: "botol", sellPrice: 400_000, cost: 135_000, supplier: "sarirasa", demand: 0.3, step: 0.1 },
      { key: "cokelat", name: "Bubuk Cokelat", sku: "CKL-BBK", category: "Sirup dan pemanis", baseUnit: "kg", sellPrice: 900_000, cost: 140_000, supplier: "sarirasa", demand: 0.35, step: 0.05 },
      { key: "cup", name: "Gelas Plastik 16 oz", sku: "CUP-16", category: "Kemasan", baseUnit: "pcs", sellPrice: 20_000, cost: 650, supplier: "kemasan", demand: 85, weekend: 1.7, orderUnit: { unit: "dus", factor: 1000 }, stocktakeVariance: [-40, -25] },
      { key: "croissant", name: "Croissant Beku", sku: "CRS-BKU", category: "Kue", baseUnit: "pcs", sellPrice: 28_000, cost: 11_000, supplier: "rotibeku", demand: 12, weekend: 1.5, orderUnit: { unit: "dus", factor: 24 }, shelfLife: 30 },
      { key: "es", name: "Es Batu Kristal 10 kg", sku: "ES-10K", category: "Es dan air", baseUnit: "sak", sellPrice: 300_000, cost: 15_000, supplier: "es", demand: 4, weekend: 1.5, safetyDays: 1 },
      { key: "galon", name: "Air Galon 19 L", sku: "AIR-GLN", category: "Es dan air", baseUnit: "galon", sellPrice: 200_000, cost: 22_000, supplier: "es", demand: 1.3, safetyDays: 1 },
    ],
  },
  {
    key: "apotek",
    name: "Apotek Sehat Sentosa",
    slug: "sehat-sentosa",
    businessType: "pharmacy",
    accentColor: "#2F5D9A",
    issueReason: "sale",
    warehouses: [{ code: "APT", name: "Apotek" }],
    categories: ["Obat bebas", "Obat keras", "Vitamin", "Alat kesehatan", "Perawatan"],
    members: [
      { user: "sari", role: "owner" },
      { user: "bayu", role: "warehouse_staff" },
    ],
    stocktakeDaysAgo: [33, 5],
    suppliers: [
      { key: "sehat", name: "PBF Sehat Farma", contactName: "Bu Ratna", phone: "+628000000301", leadTimeDays: 2, orderDays: [] },
      { key: "medika", name: "PBF Medika Utama", contactName: "Pak Hadi", phone: "+628000000302", leadTimeDays: 3, orderDays: ["tue", "fri"] },
    ],
    products: [
      { key: "pct", name: "Paracetamol 500 mg (strip 10)", sku: "OBT-PCT-500", category: "Obat bebas", baseUnit: "strip", sellPrice: 4_000, cost: 2_600, supplier: "sehat", demand: 9, orderUnit: { unit: "box", factor: 10 }, shelfLife: 730, forgetDays: 6 },
      { key: "amox", name: "Amoksisilin 500 mg (strip 10)", sku: "OBK-AMX-500", category: "Obat keras", baseUnit: "strip", sellPrice: 9_000, cost: 5_500, supplier: "medika", demand: 3, orderUnit: { unit: "box", factor: 10 }, shelfLife: 540, forgetDays: 8 },
      { key: "ibu", name: "Ibuprofen 400 mg (strip 10)", sku: "OBK-IBU-400", category: "Obat keras", baseUnit: "strip", sellPrice: 7_500, cost: 4_300, supplier: "medika", demand: 2.2, orderUnit: { unit: "box", factor: 10 }, shelfLife: 600 },
      { key: "cetirizine", name: "Cetirizine 10 mg (strip 10)", sku: "OBK-CTZ-10", category: "Obat keras", baseUnit: "strip", sellPrice: 8_500, cost: 4_800, supplier: "medika", demand: 1.4, orderUnit: { unit: "box", factor: 10 }, shelfLife: 600 },
      { key: "vitc", name: "Vitamin C 500 mg (strip 10)", sku: "VIT-C-500", category: "Vitamin", baseUnit: "strip", sellPrice: 6_000, cost: 3_800, supplier: "sehat", demand: 5, weekend: 1.2, orderUnit: { unit: "box", factor: 10 }, shelfLife: 600 },
      { key: "batuk", name: "Sirup Obat Batuk 100 ml", sku: "OBT-BTK-100", category: "Obat bebas", baseUnit: "botol", sellPrice: 21_000, cost: 15_500, supplier: "sehat", demand: 2.5, orderUnit: { unit: "dus", factor: 12 }, shelfLife: 500, extraBatch: { receivedDaysAgo: 4, expiresInDays: 6, qty: 30 } },
      { key: "antasida", name: "Antasida Tablet (strip 10)", sku: "OBT-ANT", category: "Obat bebas", baseUnit: "strip", sellPrice: 5_500, cost: 3_200, supplier: "sehat", demand: 2, orderUnit: { unit: "box", factor: 10 }, shelfLife: 700 },
      { key: "oralit", name: "Oralit 200 ml (sachet)", sku: "OBT-ORL", category: "Obat bebas", baseUnit: "sachet", sellPrice: 2_000, cost: 1_100, supplier: "sehat", demand: 1.5, orderUnit: { unit: "box", factor: 50 }, shelfLife: 700 },
      { key: "kayuputih", name: "Minyak Kayu Putih 60 ml", sku: "PRW-MKP-60", category: "Perawatan", baseUnit: "botol", sellPrice: 24_000, cost: 18_500, supplier: "sehat", demand: 1.8, orderUnit: { unit: "dus", factor: 12 }, shelfLife: 900 },
      { key: "tetesmata", name: "Tetes Mata 15 ml", sku: "OBT-TTM-15", category: "Obat bebas", baseUnit: "botol", sellPrice: 17_000, cost: 11_500, supplier: "medika", demand: 0.6, orderUnit: { unit: "box", factor: 12 }, shelfLife: 300, extraBatch: { receivedDaysAgo: 3, expiresInDays: -1, qty: 3 } },
      { key: "salep", name: "Salep Kulit 10 g", sku: "OBT-SLP-10", category: "Obat bebas", baseUnit: "tube", sellPrice: 18_000, cost: 12_000, supplier: "medika", demand: 0.7, orderUnit: { unit: "box", factor: 12 }, shelfLife: 600 },
      { key: "plester", name: "Plester Luka (isi 10)", sku: "ALK-PLS-10", category: "Alat kesehatan", baseUnit: "pcs", sellPrice: 6_000, cost: 3_900, supplier: "sehat", demand: 2, orderUnit: { unit: "box", factor: 20 }, shelfLife: 1000, stocktakeVariance: [-2, -1] },
      { key: "kasa", name: "Kasa Steril 16 x 16 cm", sku: "ALK-KSA-16", category: "Alat kesehatan", baseUnit: "pcs", sellPrice: 9_500, cost: 6_000, supplier: "sehat", demand: 0.8, orderUnit: { unit: "box", factor: 10 }, shelfLife: 1000 },
      { key: "alkohol", name: "Alkohol 70% 100 ml", sku: "ALK-ALK-100", category: "Alat kesehatan", baseUnit: "botol", sellPrice: 8_000, cost: 5_200, supplier: "sehat", demand: 1.2, orderUnit: { unit: "dus", factor: 24 }, shelfLife: 900 },
      { key: "masker", name: "Masker Medis (isi 50)", sku: "ALK-MSK-50", category: "Alat kesehatan", baseUnit: "box", sellPrice: 32_000, cost: 21_000, supplier: "sehat", demand: 0.9, shelfLife: 1000 },
      { key: "termo", name: "Termometer Digital", sku: "ALK-TRM", category: "Alat kesehatan", baseUnit: "pcs", sellPrice: 45_000, cost: 29_000, supplier: "medika", demand: 0.15 },
    ],
  },
];
