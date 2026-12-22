<?php

/**
 * @file plugins/generic/standInAgency/StandInAgencySettings.php
 *
 * @class StandInAgencySettings
 *
 * @brief The stand-in agency has no settings of its own.
 */

namespace APP\plugins\generic\standInAgency;

use PKP\context\Context;
use PKP\doi\RegistrationAgencySettings;

class StandInAgencySettings extends RegistrationAgencySettings
{
    public function getSchema(): \stdClass
    {
        return (object) [
            'title' => 'Stand-in agency',
            'description' => 'No settings',
            'type' => 'object',
            'required' => [],
            'properties' => (object) [],
        ];
    }

    public function getFields(Context $context): array
    {
        return [];
    }
}
