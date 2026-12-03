// Sitenin varsayılan paylaşım görseli (sosyal medyada bağlantı önizlemesi)
import { ImageResponse } from "next/og";
import { OG_COLORS as C, OG_FONT_FAMILY, OG_SIZE, ogFonts } from "@/lib/og/fonts";

export const alt = "Gokostats: futbol istatistikleri ve maç analizi";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: C.bg, fontFamily: OG_FONT_FAMILY }}>
        <div style={{ display: "flex", fontSize: 150, color: C.ink, letterSpacing: -2, lineHeight: 1 }}>
          GOKO<span style={{ color: C.pink }}>STATS</span>
        </div>
        <div style={{ display: "flex", marginTop: 30, fontSize: 52, color: C.ink, background: C.yellow, padding: "8px 28px", border: `6px solid ${C.ink}`, borderRadius: 28, alignSelf: "flex-start", transform: "rotate(-2deg)" }}>
          FUTBOL İSTATİSTİKLERİ · MAÇ ANALİZİ
        </div>
        <div style={{ display: "flex", marginTop: 44, gap: 20, fontSize: 36, color: C.purple }}>
          TRENDLER · SKOR TAHMİNİ · GOL OLASILIKLARI · KARŞILAŞTIRMA
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
