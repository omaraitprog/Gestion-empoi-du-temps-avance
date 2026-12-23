<?php

namespace App\Services\Solver;

use RuntimeException;
use Symfony\Component\Process\Process;

class SolverRunner
{
    /**
     * Exécute le script Python CP-SAT.
     *
     * @param  array<string, mixed>  $problem
     * @return array{statut: string, message?: string, seances?: list<array<string, mixed>>, contraintes_bloquees?: list<string>, meta?: array<string, mixed>}
     */
    public function run(array $problem): array
    {
        $script = (string) config('solver.script');
        $python = (string) config('solver.python');
        $requestedTimeout = (int) ceil((float) ($problem['parametres']['timeout_s'] ?? 60));
        $timeout = max((int) config('solver.timeout', 120), $requestedTimeout + 30);

        if (! is_file($script)) {
            throw new RuntimeException("Script solveur introuvable : {$script}");
        }

        $dir = sys_get_temp_dir().DIRECTORY_SEPARATOR.'edt-solver-'.bin2hex(random_bytes(8));
        if (! mkdir($dir, 0700, true) && ! is_dir($dir)) {
            throw new RuntimeException('Impossible de créer le dossier temporaire du solveur.');
        }

        $inputPath = $dir.DIRECTORY_SEPARATOR.'input.json';
        $outputPath = $dir.DIRECTORY_SEPARATOR.'output.json';

        try {
            file_put_contents($inputPath, json_encode($problem, JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE));

            $process = new Process([$python, $script, $inputPath, $outputPath]);
            $process->setTimeout($timeout);
            $process->run();

            $stderr = trim($process->getErrorOutput());
            $stdout = trim($process->getOutput());

            if (! $process->isSuccessful() && ! is_file($outputPath)) {
                if (str_contains($stderr, 'OR-Tools') || str_contains($stdout, 'OR-Tools')) {
                    throw new RuntimeException(
                        'OR-Tools est introuvable. Installez-le avec : python -m pip install -r requirements.txt (Python 64 bits).'
                    );
                }

                $detail = $stderr !== '' ? $stderr : ($stdout !== '' ? $stdout : 'code '.$process->getExitCode());
                throw new RuntimeException('Échec du solveur : '.$detail);
            }

            if (! is_file($outputPath)) {
                throw new RuntimeException('Le solveur n’a produit aucun fichier de sortie.');
            }

            /** @var array<string, mixed> $result */
            $result = json_decode((string) file_get_contents($outputPath), true, 512, JSON_THROW_ON_ERROR);

            if (! isset($result['statut']) || ! is_string($result['statut'])) {
                throw new RuntimeException('Sortie solveur invalide : statut manquant.');
            }

            return $result;
        } catch (\JsonException $e) {
            throw new RuntimeException('JSON solveur invalide : '.$e->getMessage(), 0, $e);
        } finally {
            foreach ([$inputPath, $outputPath] as $path) {
                if (is_file($path)) {
                    @unlink($path);
                }
            }
            if (is_dir($dir)) {
                @rmdir($dir);
            }
        }
    }
}
