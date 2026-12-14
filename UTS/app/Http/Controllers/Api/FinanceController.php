<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChartOfAccount;
use App\Models\JournalEntry;
use App\Models\JournalEntryLine;
use App\Services\Tenancy\TeamContext;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class FinanceController extends Controller
{
    public function indexCoa(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $accounts = ChartOfAccount::where('team_id', $team->id)
            ->when($request->query('type'), fn ($q, $type) => $q->where('type', $type))
            ->orderBy('code')
            ->get();

        return response()->json([
            'status' => 'sukses',
            'data' => $accounts,
        ]);
    }

    public function storeCoa(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $validated = $request->validate([
            'code' => 'required|string|max:50',
            'name' => 'required|string|max:255',
            'type' => 'required|in:asset,liability,equity,revenue,expense',
            'parent_id' => 'nullable|exists:charts_of_accounts,id',
            'is_active' => 'boolean',
        ]);

        $validated['team_id'] = $team->id;
        $account = ChartOfAccount::create($validated);

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Akun COA berhasil ditambahkan.',
            'data' => $account,
        ], Response::HTTP_CREATED);
    }

    public function indexJournals(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $journals = JournalEntry::where('team_id', $team->id)
            ->with(['lines.account'])
            ->orderByDesc('date')
            ->orderByDesc('id')
            ->paginate($request->query('per_page', 15));

        return response()->json([
            'status' => 'sukses',
            'data' => $journals,
        ]);
    }

    public function storeJournal(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();

        $validated = $request->validate([
            'transaction_number' => 'required|string|max:100',
            'date' => 'required|date',
            'description' => 'nullable|string',
            'lines' => 'required|array|min:2',
            'lines.*.account_id' => 'required|exists:charts_of_accounts,id',
            'lines.*.debit' => 'required|numeric|min:0',
            'lines.*.credit' => 'required|numeric|min:0',
        ]);

        $lines = $validated['lines'];
        $totalDebit = 0.0;
        $totalCredit = 0.0;

        if (is_array($lines)) {
            foreach ($lines as $line) {
                if (! is_array($line)) {
                    continue;
                }

                $totalDebit += (float) ($line['debit'] ?? 0);
                $totalCredit += (float) ($line['credit'] ?? 0);
            }
        }

        if (abs($totalDebit - $totalCredit) > 0.01) {
            return response()->json([
                'type' => 'https://warungpakhendy.test/problem/jurnal-tidak-seimbang',
                'title' => 'Jurnal Akuntansi Tidak Seimbang',
                'status' => 422,
                'detail' => "Total debit ($totalDebit) harus sama dengan total kredit ($totalCredit).",
                'instance' => $request->path(),
            ], Response::HTTP_UNPROCESSABLE_ENTITY, ['Content-Type' => 'application/problem+json']);
        }

        $journal = DB::transaction(function () use ($team, $validated) {
            $je = JournalEntry::create([
                'team_id' => $team->id,
                'transaction_number' => $validated['transaction_number'],
                'date' => $validated['date'],
                'description' => $validated['description'] ?? null,
                'status' => 'posted',
            ]);

            foreach ($validated['lines'] as $line) {
                JournalEntryLine::create([
                    'journal_entry_id' => $je->id,
                    'account_id' => $line['account_id'],
                    'debit' => $line['debit'],
                    'credit' => $line['credit'],
                ]);
            }

            return $je->load('lines.account');
        });

        return response()->json([
            'status' => 'sukses',
            'pesan' => 'Jurnal akuntansi berhasil dicatat.',
            'data' => $journal,
        ], Response::HTTP_CREATED);
    }

    public function profitLoss(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $startDate = $request->query('start_date', now()->startOfMonth()->toDateString());
        $endDate = $request->query('end_date', now()->endOfMonth()->toDateString());

        $revenues = DB::table('journal_entry_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
            ->join('charts_of_accounts', 'charts_of_accounts.id', '=', 'journal_entry_lines.account_id')
            ->where('journal_entries.team_id', $team->id)
            ->where('charts_of_accounts.type', 'revenue')
            ->whereRaw('date(journal_entries.date) BETWEEN ? AND ?', [$startDate, $endDate])
            ->select('charts_of_accounts.id', 'charts_of_accounts.code', 'charts_of_accounts.name', DB::raw('SUM(journal_entry_lines.credit - journal_entry_lines.debit) as total'))
            ->groupBy('charts_of_accounts.id', 'charts_of_accounts.code', 'charts_of_accounts.name')
            ->get();

        $expenses = DB::table('journal_entry_lines')
            ->join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
            ->join('charts_of_accounts', 'charts_of_accounts.id', '=', 'journal_entry_lines.account_id')
            ->where('journal_entries.team_id', $team->id)
            ->where('charts_of_accounts.type', 'expense')
            ->whereRaw('date(journal_entries.date) BETWEEN ? AND ?', [$startDate, $endDate])
            ->select('charts_of_accounts.id', 'charts_of_accounts.code', 'charts_of_accounts.name', DB::raw('SUM(journal_entry_lines.debit - journal_entry_lines.credit) as total'))
            ->groupBy('charts_of_accounts.id', 'charts_of_accounts.code', 'charts_of_accounts.name')
            ->get();

        $totalRevenue = $revenues->sum('total');
        $totalExpense = $expenses->sum('total');
        $netProfit = $totalRevenue - $totalExpense;

        return response()->json([
            'status' => 'sukses',
            'period' => ['start_date' => $startDate, 'end_date' => $endDate],
            'data' => [
                'revenues' => $revenues,
                'total_revenue' => $totalRevenue,
                'expenses' => $expenses,
                'total_expense' => $totalExpense,
                'net_profit' => $netProfit,
            ],
        ]);
    }

    public function balanceSheet(Request $request): JsonResponse
    {
        $team = app(TeamContext::class)->requireTeam();
        $asOfDate = $request->query('date', now()->toDateString());

        $getAccountsByType = function ($type, $isAssetOrExpenseSign = true) use ($team, $asOfDate) {
            return DB::table('journal_entry_lines')
                ->join('journal_entries', 'journal_entries.id', '=', 'journal_entry_lines.journal_entry_id')
                ->join('charts_of_accounts', 'charts_of_accounts.id', '=', 'journal_entry_lines.account_id')
                ->where('journal_entries.team_id', $team->id)
                ->where('charts_of_accounts.type', $type)
                ->whereRaw('date(journal_entries.date) <= ?', [$asOfDate])
                ->select(
                    'charts_of_accounts.id',
                    'charts_of_accounts.code',
                    'charts_of_accounts.name',
                    DB::raw($isAssetOrExpression = $isAssetOrExpenseSign
                        ? 'SUM(journal_entry_lines.debit - journal_entry_lines.credit) as total'
                        : 'SUM(journal_entry_lines.credit - journal_entry_lines.debit) as total')
                )
                ->groupBy('charts_of_accounts.id', 'charts_of_accounts.code', 'charts_of_accounts.name')
                ->get();
        };

        $assets = $getAccountsByType('asset', true);
        $liabilities = $getAccountsByType('liability', false);
        $equity = $getAccountsByType('equity', false);

        $totalAssets = $assets->sum('total');
        $totalLiabilities = $liabilities->sum('total');
        $totalEquity = $equity->sum('total');

        return response()->json([
            'status' => 'sukses',
            'as_of_date' => $asOfDate,
            'data' => [
                'assets' => $assets,
                'total_assets' => $totalAssets,
                'liabilities' => $liabilities,
                'total_liabilities' => $totalLiabilities,
                'equity' => $equity,
                'total_equity' => $totalEquity,
                'total_liabilities_and_equity' => $totalLiabilities + $totalEquity,
            ],
        ]);
    }
}
