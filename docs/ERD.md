# Inventa: model data (ERD)

Postgres. Konvensi: kunci UUID v7, buku besar tambah-saja (saldo selalu turunan), status lewat enum dan tabel event, Row-Level Security per organisasi. Satu database, tabel bersama dengan `tenant_id`. Di mock, skema yang sama jalan di PGlite sehingga panel isolasi menjalankan kebijakan RLS sungguhan.

## 1. Diagram

```mermaid
erDiagram
    tenants ||--o{ memberships : has
    users ||--o{ memberships : joins
    tenants ||--o{ warehouses : owns
    tenants ||--o{ categories : defines
    tenants ||--o{ suppliers : works_with
    tenants ||--o{ products : catalogs
    categories |o--o{ categories : parent_of
    categories ||--o{ products : groups
    products ||--o{ product_units : converts
    products ||--o{ batches : tracked_as

    tenants ||--o{ movements : records
    movements ||--|{ movement_lines : contains
    movements |o--o| movements : reverses
    suppliers |o--o{ movements : supplies
    products ||--o{ movement_lines : moves
    batches |o--o{ movement_lines : of
    warehouses ||--o{ movement_lines : at

    warehouses ||--o{ stocktakes : counted
    stocktakes ||--|{ stocktake_lines : contains
    stocktakes |o--o| movements : posts

    products ||--o{ forecast_snapshots : forecasted
    suppliers ||--o{ purchase_orders : receives
    purchase_orders ||--|{ purchase_order_lines : contains
    products ||--o{ purchase_order_lines : ordered
    purchase_orders |o--o{ movements : fulfilled_by
    suppliers |o--o{ inbound_documents : issued
    inbound_documents ||--o{ inbound_document_lines : contains
    inbound_document_lines }o--o| products : matched_to
    inbound_documents |o--o| movements : posts
    tenants ||--o{ task_snoozes : defers
    tenants ||--o{ audit_logs : records
    isolation_test_runs ||--|{ isolation_test_results : contains

    tenants {
        uuid id PK
        text name "Toko Sumber Rejeki"
        text slug UK
        enum business_type "grocery, cafe, pharmacy"
        text currency "IDR"
        text accent_color "penanda tenant di header"
        text timezone
        enum costing_method "moving_average, fifo"
    }
    users {
        uuid id PK
        text email UK
        text name
    }
    memberships {
        uuid id PK
        uuid tenant_id FK
        uuid user_id FK
        enum role "owner, manager, warehouse_staff, viewer"
        enum status "invited, active, removed"
    }
    warehouses {
        uuid id PK
        uuid tenant_id FK
        text code
        text name
        bool is_default
    }
    categories {
        uuid id PK
        uuid tenant_id FK
        uuid parent_id FK
        text name
    }
    suppliers {
        uuid id PK
        uuid tenant_id FK
        text name
        text contact_name
        text whatsapp_phone "E.164, untuk tautan wa.me"
        int lead_time_days
        text_array order_days "hari pemasok menerima pesanan"
    }
    products {
        uuid id PK
        uuid tenant_id FK
        uuid category_id FK
        text sku
        text barcode
        text name
        text base_unit "pcs, kg, ml"
        bool track_batches
        bool track_expiry
        numeric min_stock
        numeric safety_days "default 3"
        int lead_time_days
        numeric sell_price
        text photo_url
        timestamptz archived_at
    }
    product_units {
        uuid id PK
        uuid tenant_id FK
        uuid product_id FK
        text unit "dus"
        numeric factor "1 dus = 24 pcs"
        text barcode
    }
    batches {
        uuid id PK
        uuid tenant_id FK
        uuid product_id FK
        text batch_no
        date expires_on
        timestamptz received_at
    }
    movements {
        uuid id PK
        uuid tenant_id FK
        enum type "receipt, issue, adjustment, transfer, stocktake, reversal"
        enum issue_reason "sale, usage, damaged, expired"
        text reference "no. faktur"
        uuid supplier_id FK
        uuid purchase_order_id FK
        uuid reverses_id FK
        text note
        uuid created_by FK
        timestamptz occurred_at
        timestamptz created_at
    }
    movement_lines {
        uuid id PK
        uuid tenant_id FK
        uuid movement_id FK
        uuid product_id FK
        uuid batch_id FK
        uuid warehouse_id FK
        numeric qty_delta "bertanda, satuan dasar"
        numeric unit_cost
    }
    stocktakes {
        uuid id PK
        uuid tenant_id FK
        uuid warehouse_id FK
        enum status "counting, in_review, approved, cancelled"
        enum scope "full, category, cycle"
        uuid started_by FK
        uuid approved_by FK
        uuid posted_movement_id FK
    }
    stocktake_lines {
        uuid id PK
        uuid tenant_id FK
        uuid stocktake_id FK
        uuid product_id FK
        uuid batch_id FK
        numeric system_qty "dibekukan saat mulai"
        numeric counted_qty
        numeric variance
        uuid counted_by FK
        timestamptz counted_at
        bool captured_offline
    }
    forecast_snapshots {
        uuid id PK
        uuid tenant_id FK
        uuid product_id FK
        timestamptz computed_at
        text method "weighted_ma_weekly_seasonal"
        int window_days
        numeric avg_daily_demand
        numeric on_hand
        numeric days_left
        date stockout_on
        date reorder_by
        numeric suggested_qty
        enum confidence "low, medium, high"
    }
    purchase_orders {
        uuid id PK
        uuid tenant_id FK
        uuid supplier_id FK
        text number "PO-2026-0042"
        enum status "draft, sent, partially_received, received, cancelled"
        enum channel "whatsapp, manual"
        text message_text "isi pesan yang dibuka di wa.me"
        date expected_on
        uuid created_by FK
        timestamptz sent_at
    }
    purchase_order_lines {
        uuid id PK
        uuid tenant_id FK
        uuid purchase_order_id FK
        uuid product_id FK
        numeric qty_ordered
        text unit "dus"
        numeric qty_received
        numeric unit_cost_estimate
    }
    inbound_documents {
        uuid id PK
        uuid tenant_id FK
        uuid supplier_id FK
        uuid purchase_order_id FK
        enum status "uploaded, parsed, in_review, posted, rejected"
        text parser "sample, vision_api"
        text invoice_number
        date invoice_date
        numeric total
        uuid posted_movement_id FK
        uuid reviewed_by FK
    }
    inbound_document_lines {
        uuid id PK
        uuid tenant_id FK
        uuid inbound_document_id FK
        text raw_text "baris seperti tertulis di nota"
        numeric qty
        text unit
        numeric unit_price
        uuid product_id FK "hasil pencocokan"
        numeric match_confidence "0 sampai 1"
        enum match_status "auto, confirmed, manual, ignored"
    }
    task_snoozes {
        uuid id PK
        uuid tenant_id FK
        text task_key "reorder:product_id"
        date snoozed_until
        uuid snoozed_by FK
    }
    audit_logs {
        uuid id PK
        uuid tenant_id FK
        uuid actor_id FK
        text action
        text entity
        uuid entity_id
        jsonb diff
        timestamptz at
    }
    isolation_test_runs {
        uuid id PK
        timestamptz run_at
        text trigger "manual, ci, demo"
        int passed
        int failed
    }
    isolation_test_results {
        uuid id PK
        uuid run_id FK
        text test_name "tenant A select products as tenant B"
        text sql
        uuid acting_tenant_id
        uuid target_tenant_id
        int rows_visible "harus 0"
        enum result "pass, fail"
    }
```

## 2. Aturan integritas

| Aturan | Cara dijaga |
|---|---|
| Stok tidak pernah diedit | Tidak ada kolom stok. Saldo = `sum(qty_delta)` per (produk, batch, gudang), tampilan `stock_balances` |
| Mutasi tidak bisa diubah atau dihapus | `REVOKE UPDATE, DELETE` pada `movements` dan `movement_lines`; koreksi lewat mutasi `reversal` yang menunjuk `reverses_id` |
| Transfer seimbang | Satu mutasi `transfer`: baris -qty di gudang asal, +qty di gudang tujuan; jumlah per produk = 0 |
| FEFO | Stok keluar memilih batch dengan `expires_on` terdekat yang saldonya > 0 (fungsi murni, diuji) |
| Stok tidak negatif | Diperiksa dalam transaksi sebelum baris keluar ditulis |
| Opname | `system_qty` dibekukan saat mulai; persetujuan memposting satu mutasi `stocktake` berisi selisih |
| Isolasi tenant | Setiap tabel tenant: `ENABLE ROW LEVEL SECURITY` + kebijakan `tenant_id = current_setting('app.tenant_id')::uuid`; aplikasi memakai peran basis data tanpa `BYPASSRLS` |
| Hak akses | Kebijakan kedua per peran: `viewer` hanya `SELECT`, `warehouse_staff` tidak bisa mengubah produk dan pengaturan |
| SKU unik per tenant | Unik (`tenant_id`, `sku`) dan (`tenant_id`, `barcode`), bukan global |
| Batch unik per produk | Unik (`tenant_id`, `product_id`, `batch_no`) |
| `tenant_id` di setiap tabel anak | Tabel anak (`product_units`, `movement_lines`, `stocktake_lines`) juga menyimpan `tenant_id` supaya kebijakan RLS sederhana dan tidak perlu join; kunci asing komposit (`tenant_id`, `parent_id`) mencegah anak menunjuk induk milik tenant lain |
| Pesanan dan nota tidak mengubah stok sendiri | Stok hanya berubah lewat `movements`; pesanan dan nota yang disetujui memposting satu mutasi `receipt` yang menunjuk asalnya |
| Tabel global | Hanya `users`, `isolation_test_runs`, `isolation_test_results` tanpa `tenant_id`; `users` hanya terlihat lewat `memberships` di tenant yang sama |

## 3. Hari ini: tugas sebagai tampilan turunan

Tugas harian **tidak disimpan**; dihitung dari data setiap kali dibuka (fungsi murni di `packages/domain`), sehingga selalu cocok dengan stok terbaru. Yang disimpan hanya penundaan (`task_snoozes`).

| Jenis | Muncul bila | Dampak Rupiah |
|---|---|---|
| `reorder` | `reorder_by` hari ini atau sudah lewat, dan belum ada pesanan terbuka | Perkiraan penjualan hilang = permintaan harian × hari kosong × harga jual |
| `expiry` | Batch kedaluwarsa dalam ≤ 7 hari dan masih ada stok | Nilai stok batch itu |
| `recount` | Selisih opname ≥ 2 kali berturut-turut, atau saldo negatif tertahan | Nilai selisih terakhir |

Urutan: dampak Rupiah terbesar dulu, lalu tanggal terdekat.

## 4. Tampilan turunan

- `stock_balances(tenant_id, product_id, batch_id, warehouse_id, qty, value)`
- `daily_demand(tenant_id, product_id, date, qty_out)` sumber prakiraan
- `expiring_soon(tenant_id, batch_id, expires_on, qty)`
- `slow_movers(tenant_id, product_id, days_since_last_issue)`

## 5. Prakiraan hari tersisa (ringkas)

Rata-rata permintaan harian tertimbang 28 hari terakhir dengan faktor hari dalam pekan (akhir pekan lebih ramai) → `days_left = on_hand / permintaan harian berikutnya`, dihitung maju hari demi hari. `reorder_by = stockout_on - lead_time_days - safety_days`. Keyakinan rendah bila riwayat < 14 hari atau permintaan sangat tidak teratur. Ditulis sebagai fungsi murni dan diuji dengan data seed 90 hari.
