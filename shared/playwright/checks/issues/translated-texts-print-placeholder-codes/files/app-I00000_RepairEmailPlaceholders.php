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
 */

namespace APP\migration\upgrade\v3_5_0;

class I00000_RepairEmailPlaceholders extends \PKP\migration\upgrade\v3_5_0\I00000_RepairEmailPlaceholders
{
    protected function getCorrections(): array
    {
        return [
            ...parent::getCorrections(),
/*APP*/
        ];
    }
}
