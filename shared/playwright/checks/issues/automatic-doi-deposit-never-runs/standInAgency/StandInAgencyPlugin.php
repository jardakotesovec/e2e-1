<?php

/**
 * @file plugins/generic/standInAgency/StandInAgencyPlugin.php
 *
 * @class StandInAgencyPlugin
 *
 * @brief A DOI registration agency for tests on a press, which ships none (pkp/pkp-lib#14036).
 *   It offers itself on the "Registration" tab as a real agency plugin does and sends nothing
 *   anywhere: a deposit marks the monograph's DOI "Registered", so the DOIs page shows that
 *   the deposit job ran. For a test install only.
 */

namespace APP\plugins\generic\standInAgency;

use APP\facades\Repo;
use APP\plugins\IDoiRegistrationAgency;
use PKP\context\Context;
use PKP\doi\RegistrationAgencySettings;
use PKP\plugins\GenericPlugin;
use PKP\plugins\Hook;

class StandInAgencyPlugin extends GenericPlugin implements IDoiRegistrationAgency
{
    public function getDisplayName(): string
    {
        return 'Stand-in DOI Agency Plugin';
    }

    public function getDescription(): string
    {
        return 'A DOI registration agency for tests: a deposit is recorded and sent nowhere.';
    }

    public function register($category, $path, $mainContextId = null): bool
    {
        $success = parent::register($category, $path, $mainContextId);
        if ($success && $this->getEnabled($mainContextId)) {
            Hook::add('DoiSettingsForm::setEnabledRegistrationAgencies', $this->addAsRegistrationAgencyOption(...));
            Hook::add('DoiSetupSettingsForm::getObjectTypes', $this->addAllowedObjectTypes(...));
        }
        return $success;
    }

    public function addAsRegistrationAgencyOption(string $hookName, array $args): bool
    {
        $args[0]->add($this);
        return Hook::CONTINUE;
    }

    public function addAllowedObjectTypes(string $hookName, array $args): bool
    {
        $options = &$args[0];
        foreach ($options as &$option) {
            if (in_array($option['value'], $this->getAllowedDoiTypes())) {
                $option['allowedBy'][] = $this->getName();
            }
        }
        return Hook::CONTINUE;
    }

    public function exportSubmissions(array $submissions, Context $context): array
    {
        return ['temporaryFileId' => null, 'xmlErrors' => ['The stand-in agency exports nothing.']];
    }

    public function depositSubmissions(array $submissions, Context $context): array
    {
        foreach ($submissions as $submission) {
            $doiId = $submission->getCurrentPublication()->getData('doiId');
            if ($doiId) {
                Repo::doi()->markRegistered($doiId);
            }
        }
        return ['hasErrors' => false, 'responseMessage' => ''];
    }

    public function isPluginConfigured(Context $context): bool
    {
        return (bool) $context->getData(Context::SETTING_DOI_PREFIX);
    }

    public function getRegistrationAgencyName(): string
    {
        return 'Stand-in agency';
    }

    public function getErrorMessageKey(): ?string
    {
        return null;
    }

    public function getRegisteredMessageKey(): ?string
    {
        return null;
    }

    public function getSettingsObject(): RegistrationAgencySettings
    {
        return new StandInAgencySettings($this);
    }

    public function getAllowedDoiTypes(): array
    {
        return [Repo::doi()::TYPE_PUBLICATION];
    }
}
