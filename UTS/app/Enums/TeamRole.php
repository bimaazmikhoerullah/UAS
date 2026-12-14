<?php

namespace App\Enums;

enum TeamRole: string
{
    case Owner = 'owner';
    case Admin = 'admin';
    case Manager = 'manager';
    case Finance = 'finance';
    case Purchasing = 'purchasing';
    case Inventory = 'inventory';
    case Cashier = 'cashier';
    case Auditor = 'auditor';
    case Member = 'member';

    /**
     * Get the display label for the role.
     */
    public function label(): string
    {
        return match ($this) {
            self::Owner => 'Owner',
            self::Admin => 'Admin',
            self::Manager => 'Manager',
            self::Finance => 'Finance',
            self::Purchasing => 'Purchasing',
            self::Inventory => 'Inventory',
            self::Cashier => 'Kasir',
            self::Auditor => 'Auditor',
            self::Member => 'Member',
        };
    }

    /**
     * Get all the permissions for this role.
     *
     * @return array<TeamPermission>
     */
    public function permissions(): array
    {
        return match ($this) {
            self::Owner => TeamPermission::cases(),

            self::Admin => [
                TeamPermission::UpdateTeam,
                TeamPermission::ManageSettings,
                TeamPermission::AddMember,
                TeamPermission::UpdateMember,
                TeamPermission::RemoveMember,
                TeamPermission::CreateInvitation,
                TeamPermission::CancelInvitation,
                TeamPermission::ViewProduct,
                TeamPermission::CreateProduct,
                TeamPermission::UpdateProduct,
                TeamPermission::DeleteProduct,
                TeamPermission::ViewInventory,
                TeamPermission::AdjustInventory,
                TeamPermission::ViewSale,
                TeamPermission::CreateSale,
                TeamPermission::RefundSale,
                TeamPermission::ViewOrder,
                TeamPermission::CreateOrder,
                TeamPermission::ViewPurchasing,
                TeamPermission::ManagePurchasing,
                TeamPermission::ViewFinance,
                TeamPermission::ManageFinance,
                TeamPermission::ViewReport,
                TeamPermission::ViewAuditLog,
            ],

            self::Manager => [
                TeamPermission::AddMember,
                TeamPermission::UpdateMember,
                TeamPermission::RemoveMember,
                TeamPermission::CreateInvitation,
                TeamPermission::CancelInvitation,
                TeamPermission::ViewProduct,
                TeamPermission::CreateProduct,
                TeamPermission::UpdateProduct,
                TeamPermission::DeleteProduct,
                TeamPermission::ViewInventory,
                TeamPermission::AdjustInventory,
                TeamPermission::ViewSale,
                TeamPermission::CreateSale,
                TeamPermission::RefundSale,
                TeamPermission::ViewOrder,
                TeamPermission::CreateOrder,
                TeamPermission::ViewPurchasing,
                TeamPermission::ViewFinance,
                TeamPermission::ViewReport,
                TeamPermission::ViewAuditLog,
            ],

            self::Finance => [
                TeamPermission::ViewProduct,
                TeamPermission::ViewInventory,
                TeamPermission::ViewSale,
                TeamPermission::ViewOrder,
                TeamPermission::ViewPurchasing,
                TeamPermission::ViewFinance,
                TeamPermission::ManageFinance,
                TeamPermission::ViewReport,
                TeamPermission::ViewAuditLog,
            ],

            self::Purchasing => [
                TeamPermission::ViewProduct,
                TeamPermission::ViewInventory,
                TeamPermission::ViewOrder,
                TeamPermission::CreateOrder,
                TeamPermission::ViewPurchasing,
                TeamPermission::ManagePurchasing,
                TeamPermission::ViewReport,
            ],

            self::Inventory => [
                TeamPermission::ViewProduct,
                TeamPermission::UpdateProduct,
                TeamPermission::ViewInventory,
                TeamPermission::AdjustInventory,
                TeamPermission::ViewReport,
            ],

            self::Cashier => [
                TeamPermission::ViewProduct,
                TeamPermission::ViewInventory,
                TeamPermission::ViewSale,
                TeamPermission::CreateSale,
                TeamPermission::ViewOrder,
                TeamPermission::CreateOrder,
            ],

            self::Auditor => [
                TeamPermission::ViewProduct,
                TeamPermission::ViewInventory,
                TeamPermission::ViewSale,
                TeamPermission::ViewOrder,
                TeamPermission::ViewPurchasing,
                TeamPermission::ViewFinance,
                TeamPermission::ViewReport,
                TeamPermission::ViewAuditLog,
            ],

            self::Member => [
                TeamPermission::ViewProduct,
                TeamPermission::ViewInventory,
                TeamPermission::ViewSale,
            ],
        };
    }

    /**
     * Determine if the role has the given permission.
     */
    public function hasPermission(TeamPermission $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }

    /**
     * Get the hierarchy level for this role.
     * Higher numbers indicate higher privileges.
     */
    public function level(): int
    {
        return match ($this) {
            self::Owner => 100,
            self::Admin => 90,
            self::Manager => 70,
            self::Finance => 60,
            self::Purchasing => 55,
            self::Inventory => 50,
            self::Cashier => 40,
            self::Auditor => 30,
            self::Member => 10,
        };
    }

    /**
     * Check if this role is at least as privileged as another role.
     */
    public function isAtLeast(TeamRole $role): bool
    {
        return $this->level() >= $role->level();
    }

    /**
     * Get the roles that can be assigned to team members (excludes Owner).
     *
     * @return array<array{value: string, label: string}>
     */
    public static function assignable(): array
    {
        return collect(self::cases())
            ->filter(fn (self $role) => $role !== self::Owner)
            ->map(fn (self $role) => ['value' => $role->value, 'label' => $role->label()])
            ->values()
            ->toArray();
    }

    /**
     * Get roles that the given actor may assign.
     *
     * @return array<array{value: string, label: string}>
     */
    public static function assignableBy(TeamRole $actor): array
    {
        return collect(self::cases())
            ->filter(fn (self $role) => $role !== self::Owner && $role->level() < $actor->level())
            ->map(fn (self $role) => ['value' => $role->value, 'label' => $role->label()])
            ->values()
            ->toArray();
    }
}
