import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "RESEND_API_KEY n'est pas configurée sur ce déploiement." },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const body = await req.json();
    const { email, reference, produit, fournisseur, statut } = body as {
      email?: string;
      reference?: string;
      produit?: string;
      fournisseur?: string;
      statut?: "validee" | "fraude_confirmee";
    };

    if (!email || !reference) {
      return NextResponse.json(
        { error: "email et reference sont requis." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const estValidee = statut !== "fraude_confirmee";
    const sujet = estValidee
      ? `Votre DIPA ${reference} a été validée`
      : `Votre DIPA ${reference} n'a pas été validée`;

    const corpsHtml = estValidee
      ? `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;">
          <h2 style="color:#0E2882;">Déclaration validée</h2>
          <p>Votre Déclaration d'Importation de Produits Alimentaires a été vérifiée et <strong>validée</strong> par un agent de la DCSC.</p>
          <table style="border-collapse:collapse;margin:16px 0;">
            <tr><td style="padding:4px 12px 4px 0;color:#666;">Référence</td><td style="font-weight:600;">${reference}</td></tr>
            ${produit ? `<tr><td style="padding:4px 12px 4px 0;color:#666;">Produit</td><td>${produit}</td></tr>` : ""}
            ${fournisseur ? `<tr><td style="padding:4px 12px 4px 0;color:#666;">Fournisseur</td><td>${fournisseur}</td></tr>` : ""}
          </table>
          <p>Vous pouvez procéder à votre importation. Conservez cet email comme preuve de validation.</p>
          <p style="color:#999;font-size:12px;margin-top:32px;">Ceci est un message automatique du système Vigie — Ministère du Commerce.</p>
        </div>`
      : `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;">
          <h2 style="color:#C4100B;">Déclaration non validée</h2>
          <p>Votre déclaration référencée <strong>${reference}</strong> a été examinée et n'a <strong>pas été validée</strong> suite à des anomalies détectées.</p>
          <p>Merci de vous rapprocher de la Division de la Consommation et de la Sécurité des Consommateurs (DCSC) pour plus d'informations.</p>
          <p style="color:#999;font-size:12px;margin-top:32px;">Ceci est un message automatique du système Vigie — Ministère du Commerce.</p>
        </div>`;

    const resendResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: "Vigie <onboarding@resend.dev>",
        to: [email],
        subject: sujet,
        html: corpsHtml,
      }),
    });

    if (!resendResponse.ok) {
      const errText = await resendResponse.text();
      return NextResponse.json(
        { error: "Erreur envoi email : " + errText },
        { status: 502, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json({ envoye: true }, { headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erreur interne." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
