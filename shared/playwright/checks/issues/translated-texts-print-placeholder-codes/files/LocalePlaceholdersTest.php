<?php

/**
 * @file tests/classes/i18n/LocalePlaceholdersTest.php
 *
 * Copyright (c) 2026 Simon Fraser University
 * Copyright (c) 2026 John Willinsky
 * Distributed under the GNU GPL v3. For full terms see the file docs/COPYING.
 *
 * @class LocalePlaceholdersTest
 *
 * @ingroup tests_classes_i18n
 *
 * @brief Compare the placeholders of every translation, such as {$name}, with those of the English text.
 *
 * LocaleBundle replaces only the exact text {$name}, so a renamed or mistyped placeholder is shown to the
 * reader and its value is lost. A translation marked fuzzy is left to its translator and is not checked.
 */

namespace PKP\tests\classes\i18n;

use APP\facades\Repo;
use DirectoryIterator;
use PHPUnit\Framework\Attributes\CoversNothing;
use PHPUnit\Framework\Attributes\DataProvider;
use PKP\core\Core;
use PKP\db\XMLDAO;
use PKP\editorialTask\TemplateVariables; // main only
use PKP\i18n\translation\LocaleFile;
use PKP\tests\PKPTestCase;

#[CoversNothing]
class LocalePlaceholdersTest extends PKPTestCase
{
    protected const SOURCE_LOCALE = 'en';

    /** Variables an email is given although its mailable does not describe them */
    protected const UNDESCRIBED_VARIABLES = [
        'EDITOR_RECOMMENDATION' => ['editors'], // RecommendationNotifyEditors::recipients(), pkp/pkp-lib#9111
        'REVIEW_REQUEST' => ['messageToReviewer'], // ReviewerForm::getMailable()
    ];

    /** @var array<string, array<string, string[]>> The placeholders of the English texts, by locale directory and key */
    protected static array $source = [];

    /** @var ?array<string, string[]> The variables each email or task template text can use, by locale key */
    protected static ?array $emailVariables = null;

    public static function localeProvider(): array
    {
        $locales = [];
        foreach (static::getLocaleDirectories() as $directory) {
            foreach (new DirectoryIterator($directory) as $item) {
                if ($item->isDir() && !$item->isDot() && $item->getFilename() !== static::SOURCE_LOCALE) {
                    $locales[$item->getFilename()] = [$item->getFilename()];
                }
            }
        }
        ksort($locales);
        return $locales;
    }

    #[DataProvider('localeProvider')]
    public function testPlaceholdersAreThoseOfTheEnglishText(string $locale)
    {
        $faults = [];
        foreach (static::getLocaleDirectories() as $directory) {
            $source = static::$source[$directory] ??= static::getSourcePlaceholders($directory);
            $isCore = !str_contains($directory, '/plugins/');
            foreach (glob("{$directory}/{$locale}/*.po") as $file) {
                foreach (LocaleFile::loadTranslations($file) as $translation) {
                    $key = $translation->getOriginal();
                    if (!isset($source[$key]) || $translation->isDisabled() || $translation->getFlags()->has('fuzzy')) {
                        continue;
                    }
                    $text = implode("\n", [(string) $translation->getTranslation(), ...$translation->getPluralTranslations()]);
                    if (trim($text) !== '' && ($fault = static::findFault($key, $text, $source[$key], $isCore))) {
                        $faults[] = str_replace(Core::getBaseDir() . '/', '', $file) . " {$key}: {$fault}";
                    }
                }
            }
        }
        self::assertSame([], $faults);
    }

    /**
     * Describe what is wrong with the placeholders of a translation, or null
     *
     * @param string[] $source The placeholders of the English text
     * @param bool $isCore Whether the text is the application's or lib/pkp's, not a plugin's
     */
    protected static function findFault(string $key, string $text, array $source, bool $isCore): ?string
    {
        $placeholders = static::getPlaceholders($text);

        $rest = preg_replace('/\{\$\w+\}/u', '', $text);
        $names = implode('|', array_map(fn (string $name) => preg_quote($name, '/'), $source));
        if (preg_match('/\{\s*\$[^}<]{0,40}\}?|\$[A-Za-z]+\}' . ($names ? "|\\{\\s*(?:{$names})\\s*\\\$?\\}" : '') . '/u', $rest, $matches)) {
            return "malformed {$matches[0]}";
        }

        $emailVariables = static::getEmailVariables();
        if (preg_match('/^emails\..+\.(subject|body)$/', $key) && $isCore && !isset($emailVariables[$key])) {
            return null; // the text of an email or a task template this application does not have
        }

        $missing = array_diff($source, $placeholders);
        $unknown = array_diff($placeholders, $source, $emailVariables[$key] ?? []);
        return $missing && $unknown
            ? 'has {$' . implode('}, {$', $unknown) . '}, the English text has {$' . implode('}, {$', $missing) . '}'
            : null;
    }

    /**
     * @return string[]
     */
    protected static function getPlaceholders(string $text): array
    {
        preg_match_all('/\{\$(\w+)\}/u', $text, $matches);
        return array_values(array_unique($matches[1]));
    }

    /**
     * @return array<string, string[]>
     */
    protected static function getSourcePlaceholders(string $directory): array
    {
        $source = [];
        foreach (glob($directory . '/' . static::SOURCE_LOCALE . '/*.po') as $file) {
            foreach (LocaleFile::loadTranslations($file) as $translation) {
                $text = implode("\n", [(string) $translation->getTranslation(), ...$translation->getPluralTranslations()]);
                $source[$translation->getOriginal()] = static::getPlaceholders($text);
            }
        }
        return $source;
    }

    /**
     * @return array<string, string[]>
     */
    protected static function getEmailVariables(): array
    {
        if (static::$emailVariables !== null) {
            return static::$emailVariables;
        }

        $variables = static::UNDESCRIBED_VARIABLES;
        foreach (Repo::mailable()->map() as $mailable) {
            $templateKey = $mailable::getEmailTemplateKey();
            $variables[$templateKey] = [...($variables[$templateKey] ?? []), ...array_keys($mailable::getDataDescriptions())];
        }

        static::$emailVariables = [];
        $data = (new XMLDAO())->parseStruct(Repo::emailTemplate()->dao->getMainEmailTemplatesFilename(), ['email']);
        foreach ($data['email'] as ['attributes' => $email]) {
            foreach (['subject', 'body'] as $field) {
                static::$emailVariables[$email[$field]] = $variables[$email['alternateTo'] ?? $email['key']] ?? $variables[$email['key']] ?? [];
            }
        }

        // main only: from here
        $data = (new XMLDAO())->parseStruct(Core::getBaseDir() . '/registry/taskTemplates.xml', ['template']);
        foreach ($data['template'] as ['attributes' => $template]) {
            static::$emailVariables[$template['description']] = [
                ...(static::$emailVariables[$template['description']] ?? []),
                ...array_keys(TemplateVariables::getDataDescriptions()),
            ];
        }

        // main only: to here
        return static::$emailVariables;
    }

    /**
     * @return string[]
     */
    protected static function getLocaleDirectories(): array
    {
        $base = Core::getBaseDir();
        return array_merge(...array_map(
            fn (string $pattern) => glob("{$base}/{$pattern}", GLOB_ONLYDIR) ?: [],
            ['lib/pkp/locale', 'locale', 'lib/pkp/plugins/*/*/locale', 'plugins/*/*/locale']
        ));
    }
}
