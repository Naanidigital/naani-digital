// Verify live production deployment URLs & metadata
async function testUrls() {
  const url = "https://www.naani.in/projects/casagrand-evon-kompally";
  const res = await fetch(url, { headers: { "Cache-Control": "no-cache" } });
  const html = await res.text();

  console.log("=== CASAGRAND EVON LIVE PRODUCTION METADATA VERIFICATION ===");
  console.log("HTTP Status:", res.status);
  console.log("HTML Size:", html.length, "bytes");

  function extract(re) {
    const m = html.match(re);
    return m ? m[1] : "NOT_FOUND";
  }

  console.log("Title:", extract(/<title>([^<]*)<\/title>/i));
  console.log("Canonical:", extract(/<link\s+rel="canonical"\s+href="([^"]*)"/i));
  console.log("Meta Description:", extract(/<meta\s+name="description"\s+content="([^"]*)"/i));
  console.log("OG Title:", extract(/<meta\s+property="og:title"\s+content="([^"]*)"/i));
  console.log("OG Description:", extract(/<meta\s+property="og:description"\s+content="([^"]*)"/i));
  console.log("OG Image:", extract(/<meta\s+property="og:image"\s+content="([^"]*)"/i));
  console.log("OG URL:", extract(/<meta\s+property="og:url"\s+content="([^"]*)"/i));

  const hasReraBadge = html.includes("P02200009350");
  const hasHmda = html.includes("013326/BP/HMDA/2977/MED/2023");
  const hasJapanese = html.includes("Japanese");
  const hasPromoter = html.includes("Casagrand Hyderwise Private Limited");
  const hasLeadForm = html.includes("Schedule Private Tour") || html.includes("Express Interest");

  console.log("TG RERA P02200009350 in HTML:", hasReraBadge ? "✅ YES" : "❌ NO");
  console.log("HMDA Permit in HTML:", hasHmda ? "✅ YES" : "❌ NO");
  console.log("Japanese-Themed Architecture in HTML:", hasJapanese ? "✅ YES" : "❌ NO");
  console.log("Promoter Entity in HTML:", hasPromoter ? "✅ YES" : "❌ NO");
  console.log("Lead Form CTA in HTML:", hasLeadForm ? "✅ YES" : "❌ NO");
}

testUrls();
