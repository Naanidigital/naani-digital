// Verify live production deployment URLs
async function testUrls() {
  const urls = [
    { url: "https://naani-projects-96h3p8v8s-naanidigitals-projects.vercel.app/projects/casagrand-evon-kompally", desc: "Vercel Direct Deployment Canonical URL" },
    { url: "https://naani-projects-96h3p8v8s-naanidigitals-projects.vercel.app/projects/casagrand-evon", desc: "Vercel Direct Deployment Redirect URL" },
    { url: "https://naani-projects-96h3p8v8s-naanidigitals-projects.vercel.app/sitemaps/static.xml", desc: "Vercel Direct Deployment Static Sitemap" },
    { url: "https://www.naani.in/projects/casagrand-evon-kompally", desc: "Production Domain Canonical URL" },
    { url: "https://www.naani.in/projects/casagrand-evon", desc: "Production Domain Redirect URL" },
    { url: "https://www.naani.in/sitemaps/static.xml", desc: "Production Domain Static Sitemap" },
    { url: "https://www.naani.in/", desc: "Production Domain Homepage" },
    { url: "https://www.naani.in/projects", desc: "Production Domain Catalogue" }
  ];

  console.log("=== NAANI.IN LIVE PRODUCTION DEPLOYMENT DETAILED VERIFICATION ===\n");
  for (const item of urls) {
    try {
      const res = await fetch(item.url, { 
        redirect: "manual",
        headers: { "Cache-Control": "no-cache", "Pragma": "no-cache" }
      });
      console.log(`[${res.status}] ${item.desc}\n      URL: ${item.url}`);
      const loc = res.headers.get("location");
      if (loc) {
        console.log(`      Redirect -> ${loc}`);
      }
      if (res.status === 200) {
        const text = await res.text();
        console.log(`      Content-Length: ${text.length} chars`);
        const titleMatch = text.match(/<title>([^<]*)<\/title>/i);
        if (titleMatch) console.log(`      Title: ${titleMatch[1]}`);
        const hasRera = text.includes("P02200009350");
        const hasEvon = text.includes("Casagrand Evon");
        if (hasRera) console.log(`      ✅ TG RERA P02200009350 matched in HTML`);
        if (hasEvon) console.log(`      ✅ 'Casagrand Evon' text matched in HTML`);
        const canonicalMatch = text.match(/<link\s+rel="canonical"\s+href="([^"]*)"/i) || text.match(/<link\s+href="([^"]*)"\s+rel="canonical"/i);
        if (canonicalMatch) console.log(`      Canonical: ${canonicalMatch[1]}`);
      }
    } catch (e) {
      console.error(`      ❌ Error checking ${item.url}:`, e.message);
    }
    console.log("");
  }
}

testUrls();
