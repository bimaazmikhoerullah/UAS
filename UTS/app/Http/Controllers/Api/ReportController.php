<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\ReportFilterRequest;
use App\Models\Product;
use App\Models\SaleTransaction;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;

class ReportController extends Controller
{
    public function sales(ReportFilterRequest $request): JsonResponse
    {
        Gate::authorize('viewReports');

        $validated = $request->validated();

        $tz = config('app.timezone', 'UTC');
        $now = Carbon::now($tz);

        $startDate = isset($validated['start_date'])
            ? Carbon::parse($validated['start_date'], $tz)->startOfDay()
            : $now->copy()->startOfDay();

        $endDate = isset($validated['end_date'])
            ? Carbon::parse($validated['end_date'], $tz)->endOfDay()
            : $now->copy()->endOfDay();

        $period = $validated['period'] ?? 'day';

        // Ambil transaksi dalam rentang tanggal dengan index created_at
        $transactions = SaleTransaction::query()
            ->with('items.product')
            ->whereBetween('created_at', [$startDate, $endDate])
            ->orderBy('created_at', 'desc')
            ->get(['id', 'transaction_id', 'total_price', 'discount', 'payment_method', 'created_at']);

        // Muat semua produk dalam satu query untuk menghindari N+1 saat mencari cost
        $productSkus = $transactions->flatMap(fn ($t) => $t->items->pluck('product.sku'))->filter()->unique()->values();
        $products = Product::whereIn('sku', $productSkus)->get()->keyBy('sku');
        $hasCostData = $products->contains(fn ($p) => ! is_null($p->cost) && $p->cost > 0);

        // Agregasi ringkasan
        $grossSales = 0;
        $netSales = 0;
        $grossProfit = 0;
        $totalBills = $transactions->count();
        $productSales = [];
        $paymentMethodSales = [];

        foreach ($transactions as $transaction) {
            $items = $transaction->items;
            $transactionTotal = (int) $transaction->total_price;
            $transactionDiscount = (int) ($transaction->discount ?? 0);
            $paymentMethod = $transaction->payment_method ?? 'cash';

            $grossSales += $transactionTotal;
            $netSales += max(0, $transactionTotal - $transactionDiscount);

            // Agregasi per metode pembayaran
            if (! isset($paymentMethodSales[$paymentMethod])) {
                $paymentMethodSales[$paymentMethod] = [
                    'method' => $paymentMethod,
                    'count' => 0,
                    'revenue' => 0,
                ];
            }
            $paymentMethodSales[$paymentMethod]['count'] += 1;
            $paymentMethodSales[$paymentMethod]['revenue'] += $transactionTotal;

            foreach ($items as $item) {
                $sku = $item->product?->sku;
                if (! $sku) {
                    continue;
                }

                $quantity = (int) $item->quantity;
                $price = (int) $item->price;
                $subtotal = (int) $item->subtotal;
                $name = $item->name ?? '';

                if (! isset($productSales[$sku])) {
                    $productSales[$sku] = [
                        'sku' => $sku,
                        'name' => $name,
                        'quantity_sold' => 0,
                        'revenue' => 0,
                    ];
                }

                $productSales[$sku]['quantity_sold'] += $quantity;
                $productSales[$sku]['revenue'] += $subtotal;

                // Hitung profit hanya jika cost tersedia
                if ($hasCostData) {
                    $product = $products->get($sku);
                    $cost = $product && ! is_null($product->cost) ? (int) $product->cost : 0;
                    $grossProfit += max(0, ($price - $cost) * $quantity);
                }
            }
        }

        $grossMargin = $grossSales > 0 && $hasCostData
            ? round(($grossProfit / $grossSales) * 100, 2)
            : null;

        $avgPerBill = $totalBills > 0 ? round($netSales / $totalBills, 2) : 0;

        // Top products berdasarkan quantity
        $topProducts = collect($productSales)
            ->sortByDesc('quantity_sold')
            ->take(10)
            ->values()
            ->map(fn ($p) => [
                'sku' => $p['sku'],
                'name' => $p['name'],
                'quantity_sold' => $p['quantity_sold'],
                'revenue' => $p['revenue'],
            ]);

        // Produk dengan penjualan terendah (yang masih terjual tapi sedikit)
        $lowestSellingProducts = collect($productSales)
            ->sortBy('quantity_sold')
            ->take(5)
            ->values()
            ->map(fn ($p) => [
                'sku' => $p['sku'],
                'name' => $p['name'],
                'quantity_sold' => $p['quantity_sold'],
                'revenue' => $p['revenue'],
            ]);

        // Data grafik berdasarkan periode
        $chartData = $this->buildChartData($transactions, $period, $startDate, $endDate, $tz);

        // Peak sales
        $peakSales = null;
        if ($chartData->count() > 0) {
            $peak = $chartData->sortByDesc('revenue')->first();
            $peakSales = [
                'period' => $peak['label'],
                'revenue' => (int) $peak['revenue'],
                'transactions' => (int) $peak['transactions'],
            ];
        }

        // Pembayaran metode distribution
        $paymentMethods = array_values($paymentMethodSales);

        return response()->json([
            'report' => 'sales',
            'generated_at' => now()->toIso8601String(),
            // Backward-compatible field names
            'total_revenue' => $grossSales,
            'total_transactions' => $totalBills,
            // New field names
            'period' => $period,
            'start_date' => $startDate->toDateString(),
            'end_date' => $endDate->toDateString(),
            'timezone' => $tz,
            'gross_sales' => $grossSales,
            'net_sales' => $netSales,
            'gross_profit' => $hasCostData ? $grossProfit : null,
            'gross_margin' => $grossMargin,
            'has_cost_data' => $hasCostData,
            'total_bills' => $totalBills,
            'avg_per_bill' => $avgPerBill,
            'top_products' => $topProducts,
            'lowest_selling_products' => $lowestSellingProducts,
            'chart' => $chartData,
            'peak_sales' => $peakSales,
            'payment_methods' => $paymentMethods,
        ]);
    }

    public function stock(ReportFilterRequest $request): JsonResponse
    {
        Gate::authorize('viewReports');

        $validated = $request->validated();
        $tz = config('app.timezone', 'UTC');

        $products = Product::query()
            ->when(($validated['start_date'] ?? null) || ($validated['end_date'] ?? null), function ($query) use ($validated, $tz) {
                if ($validated['start_date'] ?? null) {
                    $query->where('created_at', '>=', Carbon::parse($validated['start_date'], $tz)->startOfDay());
                }
                if ($validated['end_date'] ?? null) {
                    $query->where('created_at', '<=', Carbon::parse($validated['end_date'], $tz)->endOfDay());
                }
            })
            ->get(['id', 'sku', 'name', 'harga', 'stock', 'minimum_stock', 'cost', 'created_at']);

        $totalProducts = $products->count();
        $totalUnits = (int) $products->sum('stock');
        $stockValue = (int) $products->sum(fn ($p) => (int) $p->stock * (int) ($p->harga ?? 0));
        $inventoryValue = (int) $products->sum(fn ($p) => (int) $p->stock * (int) ($p->cost ?? 0));
        $lowStockCount = $products->filter(fn ($p) => (int) $p->stock > 0 && (int) $p->stock <= (int) ($p->minimum_stock ?? 5))->count();
        $outOfStockCount = $products->where('stock', 0)->count();

        // Daftar produk yang perlu direstok
        $restockList = $products->filter(fn ($p) => (int) $p->stock <= (int) ($p->minimum_stock ?? 5))
            ->map(fn ($p) => [
                'sku' => $p->sku,
                'name' => $p->name,
                'stock' => (int) $p->stock,
                'minimum_stock' => (int) ($p->minimum_stock ?? 5),
                'status' => (int) $p->stock === 0 ? 'out_of_stock' : 'low_stock',
                'suggested_restock' => (int) ($p->minimum_stock ?? 5) - (int) $p->stock,
            ])
            ->values();

        // Produk dengan stok tertinggi
        $topStockProducts = $products->sortByDesc('stock')->take(5)->map(fn ($p) => [
            'sku' => $p->sku,
            'name' => $p->name,
            'stock' => (int) $p->stock,
        ])->values();

        return response()->json([
            'report' => 'stock',
            'generated_at' => now()->toIso8601String(),
            'start_date' => $validated['start_date'] ?? null,
            'end_date' => $validated['end_date'] ?? null,
            'timezone' => $tz,
            'total_products' => $totalProducts,
            'total_units' => $totalUnits,
            'stock_value' => $stockValue,
            'inventory_value' => $inventoryValue,
            'low_stock_count' => $lowStockCount,
            'out_of_stock_count' => $outOfStockCount,
            'restock_list' => $restockList,
            'top_stock_products' => $topStockProducts,
        ]);
    }

    public function productAnalytics(ReportFilterRequest $request): JsonResponse
    {
        Gate::authorize('viewReports');

        $validated = $request->validated();
        $tz = config('app.timezone', 'UTC');
        $limit = (int) ($validated['limit'] ?? 10);

        $startDate = isset($validated['start_date'])
            ? Carbon::parse($validated['start_date'], $tz)->startOfDay()
            : null;

        $endDate = isset($validated['end_date'])
            ? Carbon::parse($validated['end_date'], $tz)->endOfDay()
            : null;

        $query = SaleTransaction::query();
        if ($startDate) {
            $query->where('created_at', '>=', $startDate);
        }
        if ($endDate) {
            $query->where('created_at', '<=', $endDate);
        }

        $transactions = $query->with('items.product')
            ->orderBy('created_at', 'desc')
            ->get(['id', 'transaction_id', 'total_price', 'created_at']);

        // Muat semua produk dalam satu query
        $productSkus = $transactions->flatMap(fn ($t) => $t->items->pluck('product.sku'))->filter()->unique()->values();
        $products = Product::whereIn('sku', $productSkus)->get()->keyBy('sku');
        $hasCostData = $products->contains(fn ($p) => ! is_null($p->cost) && $p->cost > 0);

        $productSales = [];

        foreach ($transactions as $transaction) {
            $items = $transaction->items;

            foreach ($items as $item) {
                $sku = $item->product?->sku;
                if (! $sku) {
                    continue;
                }

                $quantity = (int) $item->quantity;
                $price = (int) $item->price;
                $subtotal = (int) $item->subtotal;
                $name = $item->name ?? '';

                if (! isset($productSales[$sku])) {
                    $productSales[$sku] = [
                        'sku' => $sku,
                        'name' => $name,
                        'quantity_sold' => 0,
                        'revenue' => 0,
                        'profit' => 0,
                    ];
                }

                $productSales[$sku]['quantity_sold'] += $quantity;
                $productSales[$sku]['revenue'] += $subtotal;

                if ($hasCostData) {
                    $product = $products->get($sku);
                    $cost = $product && ! is_null($product->cost) ? (int) $product->cost : 0;
                    $productSales[$sku]['profit'] += max(0, ($price - $cost) * $quantity);
                }
            }
        }

        // Top products by revenue
        $topByRevenue = collect($productSales)
            ->sortByDesc('revenue')
            ->take($limit)
            ->values()
            ->map(fn ($p) => $this->formatProductAnalytics($p, $hasCostData));

        // Top products by quantity
        $topByQuantity = collect($productSales)
            ->sortByDesc('quantity_sold')
            ->take($limit)
            ->values()
            ->map(fn ($p) => $this->formatProductAnalytics($p, $hasCostData));

        // Lowest selling products
        $lowestSelling = collect($productSales)
            ->sortBy('quantity_sold')
            ->take($limit)
            ->values()
            ->map(fn ($p) => $this->formatProductAnalytics($p, $hasCostData));

        // Products with no sales (from catalog)
        $allProductSkus = Product::pluck('sku')->toArray();
        $soldSkus = array_keys($productSales);
        $noSalesProducts = array_diff($allProductSkus, $soldSkus);
        $noSalesList = array_map(function ($sku) use ($products): array {
            $product = $products->get($sku);

            return [
                'sku' => $sku,
                'name' => $product instanceof Product ? $product->name : $sku,
                'quantity_sold' => 0,
                'revenue' => 0,
                'profit' => 0,
                'margin_pct' => null,
            ];
        }, $noSalesProducts);

        return response()->json([
            'report' => 'product_analytics',
            'generated_at' => now()->toIso8601String(),
            'start_date' => $validated['start_date'] ?? null,
            'end_date' => $validated['end_date'] ?? null,
            'timezone' => $tz,
            'has_cost_data' => $hasCostData,
            'total_products_sold' => count($productSales),
            'top_by_revenue' => $topByRevenue,
            'top_by_quantity' => $topByQuantity,
            'lowest_selling' => $lowestSelling,
            'no_sales' => array_values($noSalesList),
        ]);
    }

    public function inventoryAnalytics(ReportFilterRequest $request): JsonResponse
    {
        Gate::authorize('viewReports');

        $validated = $request->validated();
        $tz = config('app.timezone', 'UTC');

        $products = Product::query()
            ->get(['id', 'sku', 'name', 'harga', 'stock', 'minimum_stock', 'cost', 'created_at', 'updated_at']);

        $totalProducts = $products->count();
        $totalUnits = (int) $products->sum('stock');
        $stockValue = (int) $products->sum(fn ($p) => (int) $p->stock * (int) ($p->harga ?? 0));
        $inventoryValue = (int) $products->sum(fn ($p) => (int) $p->stock * (int) ($p->cost ?? 0));
        $lowStockCount = $products->filter(fn ($p) => (int) $p->stock > 0 && (int) $p->stock <= (int) ($p->minimum_stock ?? 5))->count();
        $outOfStockCount = $products->where('stock', 0)->count();
        $healthyStockCount = $products->filter(fn ($p) => (int) $p->stock > (int) ($p->minimum_stock ?? 5))->count();

        // Stock value by category (if kategori exists)
        // Products table may not have kategori column, use harga-based grouping
        $stockValueByPriceRange = [
            '0-50.000' => (int) $products->filter(fn ($p) => (int) $p->harga < 50000)->sum(fn ($p) => (int) $p->stock * (int) $p->harga),
            '50.000-100.000' => (int) $products->filter(fn ($p) => (int) $p->harga >= 50000 && (int) $p->harga < 100000)->sum(fn ($p) => (int) $p->stock * (int) $p->harga),
            '100.000-200.000' => (int) $products->filter(fn ($p) => (int) $p->harga >= 100000 && (int) $p->harga < 200000)->sum(fn ($p) => (int) $p->stock * (int) $p->harga),
            '200.000+' => (int) $products->filter(fn ($p) => (int) $p->harga >= 200000)->sum(fn ($p) => (int) $p->stock * (int) $p->harga),
        ];

        // Restock list
        $restockList = $products->filter(fn ($p) => (int) $p->stock <= (int) ($p->minimum_stock ?? 5))
            ->map(fn ($p) => [
                'sku' => $p->sku,
                'name' => $p->name,
                'stock' => (int) $p->stock,
                'minimum_stock' => (int) ($p->minimum_stock ?? 5),
                'status' => (int) $p->stock === 0 ? 'out_of_stock' : 'low_stock',
                'suggested_restock' => (int) ($p->minimum_stock ?? 5) - (int) $p->stock,
                'estimated_cost' => ((int) ($p->minimum_stock ?? 5) - (int) $p->stock) * (int) ($p->cost ?? 0),
            ])
            ->values();

        // Stock movement trend (based on updated_at as proxy)
        $stockTrend = $this->buildStockTrend($products, $tz);

        return response()->json([
            'report' => 'inventory_analytics',
            'generated_at' => now()->toIso8601String(),
            'timezone' => $tz,
            'total_products' => $totalProducts,
            'total_units' => $totalUnits,
            'stock_value' => $stockValue,
            'inventory_value' => $inventoryValue,
            'low_stock_count' => $lowStockCount,
            'out_of_stock_count' => $outOfStockCount,
            'healthy_stock_count' => $healthyStockCount,
            'stock_value_by_price_range' => $stockValueByPriceRange,
            'restock_list' => $restockList,
            'stock_trend' => $stockTrend,
        ]);
    }

    /**
     * Format product analytics item.
     *
     * @param  array{sku: string, name: string, quantity_sold: int, revenue: int, profit: int}  $p
     * @return array{sku: string, name: string, quantity_sold: int, revenue: int, profit: int|null, margin_pct: float|null}
     */
    private function formatProductAnalytics(array $p, bool $hasCostData): array
    {
        $marginPct = null;
        if ($hasCostData && $p['revenue'] > 0) {
            $marginPct = round(($p['profit'] / $p['revenue']) * 100, 2);
        }

        return [
            'sku' => $p['sku'],
            'name' => $p['name'],
            'quantity_sold' => $p['quantity_sold'],
            'revenue' => $p['revenue'],
            'profit' => $hasCostData ? $p['profit'] : null,
            'margin_pct' => $marginPct,
        ];
    }

    /**
     * Build stock trend based on product update dates.
     *
     * @param  Collection<int, Product>  $products
     * @return Collection<int, array{label: string, date: string, products_updated: int, total_stock: int}>
     */
    private function buildStockTrend(Collection $products, string $tz): Collection
    {
        $trend = [];
        $now = Carbon::now($tz);
        $start = $now->copy()->subDays(6)->startOfDay();

        // Initialize 7 days
        for ($i = 0; $i < 7; $i++) {
            $date = $start->copy()->addDays($i);
            $label = $date->format('d M');
            $trend[$label] = [
                'label' => $label,
                'date' => $date->format('Y-m-d'),
                'products_updated' => 0,
                'total_stock' => 0,
            ];
        }

        foreach ($products as $product) {
            $updatedAt = Carbon::parse($product->updated_at, $tz);
            if ($updatedAt < $start) {
                continue;
            }

            $label = $updatedAt->format('d M');
            if (isset($trend[$label])) {
                $trend[$label]['products_updated'] += 1;
                $trend[$label]['total_stock'] += (int) $product->stock;
            }
        }

        return collect(array_values($trend));
    }

    /**
     * Bangun data grafik penjualan berdasarkan periode.
     *
     * @param  \Illuminate\Database\Eloquent\Collection<int, SaleTransaction>  $transactions
     * @return Collection<int, array{label: string, revenue: int, transactions: int, date: Carbon}>
     */
    private function buildChartData(
        \Illuminate\Database\Eloquent\Collection $transactions,
        string $period,
        Carbon $startDate,
        Carbon $endDate,
        string $tz
    ): Collection {
        $chartData = [];

        $current = $startDate->copy()->startOfDay();
        $end = $endDate->copy()->endOfDay();

        while ($current <= $end) {
            $label = match ($period) {
                'week' => $current->format('Y-\WW'),
                'month' => $current->format('Y-m'),
                default => $current->format('Y-m-d'),
            };

            $chartData[$label] = [
                'label' => $this->formatChartLabel($period, $current),
                'revenue' => 0,
                'transactions' => 0,
                'date' => $current->copy(),
            ];

            $current = match ($period) {
                'week' => $current->copy()->addWeek(),
                'month' => $current->copy()->addMonth(),
                default => $current->copy()->addDay(),
            };
        }

        foreach ($transactions as $transaction) {
            $txDate = Carbon::parse($transaction->created_at, $tz);
            $label = match ($period) {
                'week' => $txDate->format('Y-\WW'),
                'month' => $txDate->format('Y-m'),
                default => $txDate->format('Y-m-d'),
            };

            if (isset($chartData[$label])) {
                $chartData[$label]['revenue'] += (int) $transaction->total_price;
                $chartData[$label]['transactions'] += 1;
            }
        }

        return collect(array_values($chartData));
    }

    /**
     * Format label grafik untuk ditampilkan.
     */
    private function formatChartLabel(string $period, Carbon $date): string
    {
        return match ($period) {
            'week' => $date->format('d M'),
            'month' => $date->format('M Y'),
            default => $date->format('d M'),
        };
    }
}
