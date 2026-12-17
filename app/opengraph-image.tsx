import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          backgroundColor: "#17191B",
          color: "#F4F1EA",
          borderTop: "12px solid #1F5C42",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "58px",
              height: "58px",
              borderRadius: "14px",
              backgroundColor: "#1F5C42",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "34px",
              fontWeight: 800,
              color: "#F4F1EA",
            }}
          >
            A
          </div>
          <span style={{ fontSize: "34px", fontWeight: 700, letterSpacing: "1px" }}>
            ARENA • TAMIL NADU
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          <div style={{ fontSize: "58px", fontWeight: 800, lineHeight: 1.1 }}>
            Discover Local Sports Tournaments &amp; Live Scores
          </div>
          <div style={{ fontSize: "26px", color: "#2FB373", fontWeight: 600 }}>
            Volleyball • Cricket • Football • Kabaddi • Athletics • Badminton • All 38 Districts
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "2px solid rgba(244,241,234,0.16)",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#F4F1EA",
          }}
        >
          <span>English &amp; தமிழ்</span>
          <span style={{ color: "#FF7588", fontWeight: 700 }}>
            Verified District Fixtures
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
