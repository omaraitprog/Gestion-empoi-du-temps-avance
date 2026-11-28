<?php

namespace App\Http\Controllers\PublicApi;

use App\Http\Controllers\Controller;
use App\Models\AnnualTrack;
use App\Models\TimetableVersion;
use App\Services\PublicApi\PublishedPdfService;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class PdfController extends Controller
{
    public function __construct(private readonly PublishedPdfService $pdfs) {}

    public function download(string $offering, string $version): BinaryFileResponse
    {
        $track = AnnualTrack::query()->where('public_id', $offering)->first();
        if (! $track) {
            throw new NotFoundHttpException('Parcours introuvable.');
        }

        $versionModel = TimetableVersion::query()
            ->where('public_id', $version)
            ->where('annual_track_id', $track->id)
            ->first();

        if (! $versionModel || ! $versionModel->isPublished()) {
            throw new NotFoundHttpException('Version publiée introuvable.');
        }

        if (! $this->pdfs->absolutePath($versionModel)) {
            $this->pdfs->generateAndStore($versionModel->fresh());
        }

        $path = $this->pdfs->absolutePath($versionModel->fresh());
        if (! $path) {
            throw new NotFoundHttpException('PDF indisponible.');
        }

        $filename = sprintf('%s-v%s.pdf', $track->program->code, $versionModel->number);

        return response()->file($path, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }
}
