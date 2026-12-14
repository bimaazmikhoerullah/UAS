<?php

namespace App\Services;

use App\Models\JournalEntry;
use App\Models\JournalEntryLine;
use Illuminate\Support\Facades\DB;

class FinanceService
{
    /**
     * Membuat jurnal entry secara atomik.
     *
     * @param  array<int, array{account_id: int, debit?: int, credit?: int}>  $lines
     */
    public function createJournalEntry(
        int $teamId,
        string $transactionNumber,
        string $date,
        string $description,
        array $lines
    ): JournalEntry {
        return DB::transaction(function () use ($teamId, $transactionNumber, $date, $description, $lines) {
            $entry = JournalEntry::create([
                'team_id' => $teamId,
                'transaction_number' => $transactionNumber,
                'date' => $date,
                'description' => $description,
                'status' => 'posted',
            ]);

            $totalDebit = 0;
            $totalCredit = 0;

            foreach ($lines as $line) {
                JournalEntryLine::create([
                    'journal_entry_id' => $entry->id,
                    'account_id' => $line['account_id'],
                    'debit' => $line['debit'] ?? 0,
                    'credit' => $line['credit'] ?? 0,
                ]);
                $totalDebit += ($line['debit'] ?? 0);
                $totalCredit += ($line['credit'] ?? 0);
            }

            if ($totalDebit !== $totalCredit) {
                throw new \RuntimeException("Jurnal tidak seimbang: Debit ($totalDebit) != Credit ($totalCredit)");
            }

            return $entry;
        });
    }
}
