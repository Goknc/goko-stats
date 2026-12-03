// Yapılandırılmış veri (schema.org JSON-LD): arama motorları sayfanın neyle ilgili olduğunu (maç, takım, oyuncu) anlar.
// "<" kaçırılır ki veri içindeki metin (takım adı vb.) script etiketini kapatamasın.
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\u003c") }} />;
}
