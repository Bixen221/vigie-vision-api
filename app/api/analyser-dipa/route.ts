import { NextRequest, NextResponse } from "next/server";

export const runtime = "edge";

// Autorise les appels depuis n'importe quelle origine (le fichier HTML statique
// de la démo Vigie peut être hébergé ailleurs que ce backend). En production,
// remplacez "*" par le domaine exact où vit vigie-fraude.html.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

const PROMPT_EXTRACTION = `Tu es un assistant qui extrait les informations d'un formulaire scanné "Déclaration d'Importation de Produits Alimentaires" (DIPA) du Ministère du Commerce du Sénégal.

Analyse l'image fournie et retourne UNIQUEMENT un objet JSON (aucun texte avant ou après, pas de balises markdown) avec exactement ces clés :

{
  "ninea": "chiffres uniquement, vide si illisible",
  "rc": "format SN.XXX.AAAA.X.NNNN, vide si illisible",
  "carteImpExp": "numéro tel qu'écrit, vide si illisible",
  "reference": "référence du document, vide si illisible",
  "fournisseur": "nom du fournisseur, vide si illisible",
  "adresseDepot": "vide si absent",
  "adresseMagasin": "vide si absent",
  "contactImportateur": "tel/fax/email tel qu'écrit, vide si absent",
  "societeTransit": "vide si absent",
  "nomAgent": "vide si absent",
  "numeroAgrement": "vide si absent",
  "ciNumero": "chiffres uniquement, vide si absent",
  "adresseTransit": "vide si absent",
  "telTransit": "chiffres uniquement, vide si absent",
  "phytoNumero": "vide si absent",
  "produit": "une valeur parmi : Riz, Huile alimentaire, Lait en poudre, Sucre, Poisson congelé, Conserves — choisis la plus proche du texte lu",
  "marque": "vide si illisible",
  "poids": "nombre (kg), 0 si illisible",
  "prixUnitaire": "nombre (FCFA), 0 si illisible",
  "valeur": "nombre (FCFA), 0 si illisible",
  "paysOrigine": "vide si illisible",
  "paysProvenance": "vide si illisible",
  "dateFabrication": "format AAAA-MM-JJ, vide si illisible",
  "dateDLC": "format AAAA-MM-JJ, vide si illisible"
}

Si un champ est manuscrit et difficile à lire avec certitude, laisse-le vide plutôt que de deviner. Ne fournis aucune explication, uniquement le JSON.`;

export async function POST(req: NextRequest) {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "ANTHROPIC_API_KEY n'est pas configurée sur ce déploiement." },
        { status: 500, headers: CORS_HEADERS }
      );
    }

    const body = await req.json();
    const { image, mediaType } = body as { image?: string; mediaType?: string };

    if (!image) {
      return NextResponse.json(
        { error: "Aucune image reçue." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const anthropicResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5",
        max_tokens: 1024,
        messages: [
          {
            role: "user",
            content: [
              {
                type: "image",
                source: {
                  type: "base64",
                  media_type: mediaType || "image/jpeg",
                  data: image,
                },
              },
              { type: "text", text: PROMPT_EXTRACTION },
            ],
          },
        ],
      }),
    });

    if (!anthropicResponse.ok) {
      const errText = await anthropicResponse.text();
      return NextResponse.json(
        { error: "Erreur API vision : " + errText },
        { status: 502, headers: CORS_HEADERS }
      );
    }

    const data = await anthropicResponse.json();
    const texte = (data.content || [])
      .filter((b: any) => b.type === "text")
      .map((b: any) => b.text)
      .join("\n")
      .trim();

    const nettoye = texte.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();

    let champsExtraits;
    try {
      champsExtraits = JSON.parse(nettoye);
    } catch {
      return NextResponse.json(
        { error: "Réponse du modèle non exploitable.", brut: texte },
        { status: 502, headers: CORS_HEADERS }
      );
    }

    return NextResponse.json({ champs: champsExtraits }, { headers: CORS_HEADERS });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Erreur interne." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
