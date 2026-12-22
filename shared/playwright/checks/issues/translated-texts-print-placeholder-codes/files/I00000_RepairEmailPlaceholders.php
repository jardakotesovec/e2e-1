<?php

/**
 * @file classes/migration/upgrade/v3_5_0/I00000_RepairEmailPlaceholders.php
 *
 * Copyright (c) 2026 Simon Fraser University
 * Copyright (c) 2026 John Willinsky
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * @class I00000_RepairEmailPlaceholders
 *
 * @brief Correct the email template variables that a translation renamed or mistyped.
 *
 * The default email templates are stored when a language is installed, so a corrected locale file does
 * not reach a site that already has the language.
 */

namespace PKP\migration\upgrade\v3_5_0;

use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use PKP\migration\Migration;

class I00000_RepairEmailPlaceholders extends Migration
{
    /**
     * The corrections, each [email key, locale, wrong text, right text]
     *
     * @return string[][]
     */
    protected function getCorrections(): array
    {
        return [
/*LIB*/
        ];
    }

    public function up(): void
    {
        foreach ($this->getCorrections() as [$emailKey, $locale, $wrong, $right]) {
            foreach (['subject', 'body'] as $field) {
                DB::table('email_templates_default_data')
                    ->where('email_key', $emailKey)
                    ->where('locale', $locale)
                    ->get()
                    ->each(function (object $row) use ($emailKey, $locale, $field, $wrong, $right): void {
                        $text = (string) $row->{$field};
                        if (($corrected = $this->correct($text, $wrong, $right)) !== $text) {
                            DB::table('email_templates_default_data')
                                ->where('email_key', $emailKey)
                                ->where('locale', $locale)
                                ->update([$field => $corrected]);
                        }
                    });

                DB::table('email_templates_settings')
                    ->whereIn('email_id', fn (Builder $query) => $query
                        ->select('email_id')
                        ->from('email_templates')
                        ->where('email_key', $emailKey)
                        ->orWhere('alternate_to', $emailKey))
                    ->where('setting_name', $field)
                    ->where('locale', $locale)
                    ->get()
                    ->each(function (object $row) use ($wrong, $right): void {
                        $text = (string) $row->setting_value;
                        if (($corrected = $this->correct($text, $wrong, $right)) !== $text) {
                            DB::table('email_templates_settings')
                                ->where('email_template_setting_id', $row->email_template_setting_id)
                                ->update(['setting_value' => $corrected]);
                        }
                    });
            }
        }
    }

    /**
     * Replace the wrong text. One without its closing bracket is not matched where the bracket follows.
     */
    protected function correct(string $text, string $wrong, string $right): string
    {
        $end = str_ends_with($wrong, '}') ? '' : '(?![\p{L}\p{N}_}])';
        return preg_replace_callback('/' . preg_quote($wrong, '/') . $end . '/u', fn () => $right, $text) ?? $text;
    }

    public function down(): void
    {
        // The wrong texts are not put back
    }
}
