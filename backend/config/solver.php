<?php

$defaultScript = dirname(base_path())
    .DIRECTORY_SEPARATOR.'solver'
    .DIRECTORY_SEPARATOR.'solver.py';

return [
    'python' => env('SOLVER_PYTHON', env('PYTHON_PATH', 'python')),
    'script' => env('SOLVER_SCRIPT', $defaultScript),
    'timeout' => (int) env('SOLVER_TIMEOUT', 150),
];
