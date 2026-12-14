<?php
// pr13000 stand-in for the DeleteCompiledDailyUsageStats task: dispatches the jobs it dispatches
// (DeleteCompiledDailyMetrics::forMonth(<month>)), for a month of our choice.
// Usage (cwd = app root): php dispatch-delete.php <appRoot> <YYYYMM>
require $argv[1] . '/tools/bootstrap.php';

class Pr13000DispatchDelete extends \PKP\cliTool\CommandLineTool
{
    public function execute(): void
    {
        $month = $this->argv[0];
        foreach (\PKP\jobs\statistics\DeleteCompiledDailyMetrics::forMonth($month) as $job) {
            dispatch($job);
        }
        echo "dispatched DeleteCompiledDailyMetrics::forMonth({$month})\n";
    }
}
$tool = new Pr13000DispatchDelete([$argv[0], $argv[2]]);
$tool->execute();
