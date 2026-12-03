// Maç sayfasının paylaşım görseli: lig, tarih, iki takım ve skor (bittiyse) ya da başlama saati
import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { TZ } from "@/lib/dates";
import { OG_COLORS as C, OG_FONT_FAMILY, OG_SIZE, ogFonts } from "@/lib/og/fonts";

export const alt = "Maç analizi · Gokostats";
export const size = OG_SIZE;
export const contentType = "image/png";
export const dynamic = "force-dynamic";

// Ad, kendi yarısında ortadaki saat / skor etiketine değmeyecek genişliğe sığsın
const fit = (name: string) => (name.length > 20 ? 50 : name.length > 14 ? 58 : name.length > 9 ? 68 : 84);

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = /^\d+$/.test(id)
    ? await prisma.match.findUnique({
        where: { id: Number(id) },
        select: { status: true, eventDate: true, homeScore: true, awayScore: true, league: { select: { name: true } }, homeTeam: { select: { name: true } }, awayTeam: { select: { name: true } } },
      })
    : null;
  const finished = m?.status === "finished" && m.homeScore !== null && m.awayScore !== null;
  const center = !m ? "?" : finished ? `${m.homeScore}-${m.awayScore}` : m.eventDate.toLocaleTimeString("tr-TR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
  const when = m?.eventDate.toLocaleDateString("tr-TR", { timeZone: TZ, day: "numeric", month: "long", year: "numeric" }) ?? "";
  // Ad yarının dış kısmında; iç kenarda etiket için boşluk bırakılır
  const side = (name: string, bg: string, inner: "left" | "right") => (
    <div
      style={{
        display: "flex", flex: 1, alignItems: "center", justifyContent: "center", background: bg, height: "100%",
        paddingTop: 30, paddingBottom: 30, paddingLeft: inner === "left" ? 190 : 36, paddingRight: inner === "right" ? 190 : 36,
      }}
    >
      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", fontSize: fit(name), color: "white", textAlign: "center", lineHeight: 1.05, textShadow: `5px 5px 0 ${C.ink}` }}>
        {name.toUpperCase()}
      </div>
    </div>
  );
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.ink, fontFamily: OG_FONT_FAMILY }}>
        <div style={{ display: "flex", flex: 1, position: "relative" }}>
          {side(m?.homeTeam.name ?? "Gokostats", C.blue, "right")}
          {side(m?.awayTeam.name ?? "", C.pink, "left")}
          <div style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ display: "flex", fontSize: 96, background: C.yellow, color: C.ink, border: `8px solid ${C.ink}`, borderRadius: 32, padding: "0 36px", transform: "rotate(-3deg)" }}>{center}</div>
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "22px 40px", fontSize: 38, color: "white" }}>
          <span>{m ? `${m.league.name.toUpperCase()} · ${when.toUpperCase()}` : ""}</span>
          <span style={{ color: C.yellow }}>GOKOSTATS</span>
        </div>
      </div>
    ),
    { ...size, fonts: await ogFonts() },
  );
}
