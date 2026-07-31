export default function Home() {
  return (
    <main style={{ fontFamily: "sans-serif", padding: 40 }}>
      <h1>Vigie — API de vision</h1>
      <p>
        Ce déploiement expose uniquement l'endpoint <code>POST /api/analyser-dipa</code>{" "}
        utilisé par la plateforme Vigie pour extraire automatiquement les champs
        d'un DIPA à partir d'une photo.
      </p>
    </main>
  );
}
