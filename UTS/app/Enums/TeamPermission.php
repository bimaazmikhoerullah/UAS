<?php

namespace App\Enums;

enum TeamPermission: string
{
    // Workspace / tim
    case UpdateTeam = 'team:update';
    case DeleteTeam = 'team:delete';
    case ManageSettings = 'settings:manage';

    // Anggota & undangan
    case AddMember = 'member:add';
    case UpdateMember = 'member:update';
    case RemoveMember = 'member:remove';
    case CreateInvitation = 'invitation:create';
    case CancelInvitation = 'invitation:cancel';

    // Katalog produk
    case ViewProduct = 'product:view';
    case CreateProduct = 'product:create';
    case UpdateProduct = 'product:update';
    case DeleteProduct = 'product:delete';

    // Outlet
    case ViewOutlet = 'outlet:view';
    case CreateOutlet = 'outlet:create';
    case UpdateOutlet = 'outlet:update';
    case DeleteOutlet = 'outlet:delete';

    // Warehouse
    case ViewWarehouse = 'warehouse:view';
    case CreateWarehouse = 'warehouse:create';
    case UpdateWarehouse = 'warehouse:update';
    case DeleteWarehouse = 'warehouse:delete';

    // Register
    case ViewRegister = 'register:view';
    case CreateRegister = 'register:create';
    case UpdateRegister = 'register:update';
    case DeleteRegister = 'register:delete';

    // Persediaan
    case ViewInventory = 'inventory:view';
    case AdjustInventory = 'inventory:adjust';

    // Penjualan / POS
    case ViewSale = 'sale:view';
    case CreateSale = 'sale:create';
    case RefundSale = 'sale:refund';

    // Order & purchasing
    case ViewOrder = 'order:view';
    case CreateOrder = 'order:create';
    case ViewPurchasing = 'purchasing:view';
    case ManagePurchasing = 'purchasing:manage';

    // Keuangan
    case ViewFinance = 'finance:view';
    case ManageFinance = 'finance:manage';

    // Laporan & audit
    case ViewReport = 'report:view';
    case ViewAuditLog = 'audit:view';

    public function label(): string
    {
        return match ($this) {
            self::UpdateTeam => 'Ubah workspace',
            self::DeleteTeam => 'Hapus workspace',
            self::ManageSettings => 'Kelola pengaturan',
            self::AddMember => 'Tambah anggota',
            self::UpdateMember => 'Ubah anggota',
            self::RemoveMember => 'Hapus anggota',
            self::CreateInvitation => 'Buat undangan',
            self::CancelInvitation => 'Batalkan undangan',
            self::ViewProduct => 'Lihat produk',
            self::CreateProduct => 'Tambah produk',
            self::UpdateProduct => 'Ubah produk',
            self::DeleteProduct => 'Hapus produk',
            self::ViewOutlet => 'Lihat outlet',
            self::CreateOutlet => 'Tambah outlet',
            self::UpdateOutlet => 'Ubah outlet',
            self::DeleteOutlet => 'Hapus outlet',
            self::ViewWarehouse => 'Lihat gudang',
            self::CreateWarehouse => 'Tambah gudang',
            self::UpdateWarehouse => 'Ubah gudang',
            self::DeleteWarehouse => 'Hapus gudang',
            self::ViewRegister => 'Lihat register',
            self::CreateRegister => 'Tambah register',
            self::UpdateRegister => 'Ubah register',
            self::DeleteRegister => 'Hapus register',
            self::ViewInventory => 'Lihat persediaan',
            self::AdjustInventory => 'Sesuaikan stok',
            self::ViewSale => 'Lihat penjualan',
            self::CreateSale => 'Buat penjualan',
            self::RefundSale => 'Refund penjualan',
            self::ViewOrder => 'Lihat order',
            self::CreateOrder => 'Buat order',
            self::ViewPurchasing => 'Lihat pembelian',
            self::ManagePurchasing => 'Kelola pembelian',
            self::ViewFinance => 'Lihat keuangan',
            self::ManageFinance => 'Kelola keuangan',
            self::ViewReport => 'Lihat laporan',
            self::ViewAuditLog => 'Lihat audit log',
        };
    }
}
