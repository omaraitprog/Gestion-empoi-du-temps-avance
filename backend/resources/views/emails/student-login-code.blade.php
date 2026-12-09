<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Code de connexion</title>
</head>
<body style="margin:0;padding:0;background:#f4f7f8;font-family:Segoe UI,Arial,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f7f8;padding:32px 16px;">
        <tr>
            <td align="center">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
                    <tr>
                        <td style="padding:28px 28px 8px;background:#0e7490;color:#ffffff;">
                            <p style="margin:0;font-size:13px;letter-spacing:0.04em;text-transform:uppercase;opacity:0.9;">Espace étudiant</p>
                            <h1 style="margin:8px 0 0;font-size:22px;font-weight:600;">{{ config('app.name') }}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding:28px;">
                            <p style="margin:0 0 16px;font-size:15px;line-height:1.5;">
                                Voici votre code de connexion à usage unique :
                            </p>
                            <p style="margin:0 0 20px;text-align:center;font-size:36px;font-weight:700;letter-spacing:0.35em;color:#0e7490;">
                                {{ $code }}
                            </p>
                            <p style="margin:0;font-size:14px;line-height:1.5;color:#475569;">
                                Ce code expire dans <strong>{{ $ttlMinutes }} minutes</strong>.
                                Si vous n’avez pas demandé cette connexion, ignorez cet e-mail.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
