import { Facebook, Instagram, Youtube, Phone, MapPin, MessageCircle, ChevronDown, Linkedin } from "lucide-react";
import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { fetchProjects, projectPath, type DBProject } from "@/lib/projectsApi";

const PinterestIcon = ({ size = 18 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.631-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12 0-6.628-5.373-12-12-12z"/>
  </svg>
);

const Footer = () => {
  const [projectsOpen, setProjectsOpen] = useState(false);
  const [allProjects, setAllProjects] = useState<DBProject[]>([]);
  useEffect(() => {
    fetchProjects().then(setAllProjects).catch(() => {});
  }, []);

  const socials = [
    { icon: Youtube, href: "https://www.youtube.com/@NaaniProjects?sub_confirmation=1", label: "YouTube" },
    { icon: Facebook, href: "https://www.facebook.com/NaaniProjects/", label: "Facebook" },
    { icon: Instagram, href: "https://www.instagram.com/naaniprojects/", label: "Instagram" },
    { icon: Linkedin, href: "https://www.linkedin.com/company/naaniprojects/", label: "LinkedIn" },
    { icon: PinterestIcon, href: "https://in.pinterest.com/naaniprojects/", label: "Pinterest" },
    { icon: MessageCircle, href: "https://wa.me/919493943946?text=Hi", label: "WhatsApp" },
  ];

  const locations = [
    "Kokapet", "Tellapur", "Miyapur", "Gachibowli",
    "Bachupally", "Tukkuguda", "Neopolis", "Financial District",
  ];

  return (
    <footer className="bg-background text-foreground border-t border-border/40 relative pt-12 pb-8">
      {/* TOP FLOATING GOLD WHATSAPP BANNER */}
      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16">
        <div className="bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500 text-slate-950 p-8 md:p-12 rounded-3xl shadow-2xl w-full max-w-6xl mx-auto text-center mb-16 relative z-10 border border-amber-300">
          <h2 className="text-3xl md:text-4xl font-extrabold text-slate-950 mb-3">
            Get Best Property Deals on WhatsApp
          </h2>
          <p className="text-slate-900 text-base md:text-lg font-bold max-w-3xl mx-auto mb-8">
            Connect with our property advisor for project details and assistance. Free for buyers.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4 w-full">
            <a
              href="https://wa.me/919493943946?text=Hi"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold w-56 h-12 inline-flex items-center justify-center gap-2 rounded-xl shadow-lg transition-all hover:scale-105"
            >
              <MessageCircle size={20} /> WhatsApp Us Now
            </a>
            <a
              href="tel:+919493943946"
              className="bg-slate-950 hover:bg-slate-900 text-amber-400 font-extrabold w-56 h-12 inline-flex items-center justify-center gap-2 rounded-xl shadow-lg border border-amber-400/40 transition-all hover:scale-105"
            >
              <Phone size={20} /> Call +91 94939 43946
            </a>
          </div>
        </div>
      </div>

      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-amber-500 via-yellow-500 to-amber-500" />

      <div className="w-full px-4 sm:px-8 lg:px-12 xl:px-16 py-8">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-10 mb-12">
          {/* COL 1: Brand & Social */}
          <div className="space-y-4">
            <Link to="/" className="flex items-center space-x-3 group">
              <div className="h-10 w-10 bg-card rounded-xl p-1 shadow-md border border-border/40 flex items-center justify-center">
                <img
                  src="/naani-projects-logo.png"
                  alt="Naani Projects Logo"
                  className="h-8 w-8 object-contain transition-transform duration-300 group-hover:scale-110"
                  width="32" height="32" loading="lazy"
                />
              </div>
              <span className="text-xl font-extrabold text-foreground">Naani <span className="text-primary">Projects</span></span>
            </Link>
            <p className="text-sm text-muted-foreground leading-relaxed font-medium">
              Explore verified apartments, villas, and gated communities across Hyderabad with direct property advice on WhatsApp.
            </p>
            <div className="flex flex-wrap gap-2.5 pt-2">
              {socials.map((s, i) => (
                <a key={i} href={s.href} target="_blank" rel="noopener noreferrer"
                  className="w-10 h-10 rounded-xl bg-card hover:bg-primary text-primary hover:text-primary-foreground transition-all duration-300 hover:scale-110 flex items-center justify-center border border-border/40"
                  aria-label={s.label}>
                  <s.icon size={18} />
                </a>
              ))}
            </div>
          </div>

          {/* COL 2: Explore & Browse Projects */}
          <div>
            <h3 className="font-extrabold text-primary mb-4 text-base tracking-wider uppercase">Explore</h3>
            <ul className="space-y-2.5 text-sm mb-6">
              {[
                { to: "/", label: "Home" },
                { to: "/projects", label: "All Projects" },
                { to: "/blog", label: "Blog & Guides" },
                { to: "/about-us", label: "About Us" },
                { to: "/contact-us", label: "Contact" },
                { to: "/privacy-policy", label: "Privacy Policy" },
              ].map((link) => (
                <li key={link.to}>
                  <Link to={link.to} className="text-foreground/80 font-bold hover:text-primary transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <h4 className="font-bold text-primary mb-2 text-sm">Browse Projects</h4>
            <div className="relative">
              <button
                onClick={() => setProjectsOpen((v) => !v)}
                aria-expanded={projectsOpen}
                className="w-full flex items-center justify-between gap-2 text-sm text-foreground font-bold hover:text-primary transition-colors border border-border/40 rounded-xl px-4 py-2.5 bg-card"
              >
                <span>All Projects ({allProjects.length || 224})</span>
                <ChevronDown size={16} className={`text-primary transition-transform ${projectsOpen ? "rotate-180" : ""}`} />
              </button>
              {projectsOpen && (
                <ul className="mt-2 max-h-64 overflow-y-auto rounded-xl border border-border/60 bg-card shadow-2xl divide-y divide-border/30 absolute left-0 right-0 z-30">
                  {allProjects.map((p) => (
                    <li key={p.id}>
                      <Link to={projectPath(p)} onClick={() => setProjectsOpen(false)}
                        className="block px-4 py-2.5 text-xs text-foreground/80 hover:text-primary hover:bg-primary/10 transition-colors">
                        <span className="font-bold">{p.name}</span>
                        <span className="block text-[10px] text-primary/80 mt-0.5">{p.location}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          {/* COL 3: Top Locations */}
          <div>
            <h3 className="font-extrabold text-white mb-4 text-base tracking-wider uppercase text-amber-400">Top Locations</h3>
            <ul className="space-y-2 text-sm">
              {locations.map((loc) => (
                <li key={loc}>
                  <Link to="/projects" className="text-slate-300 hover:text-amber-400 transition-colors font-medium">
                    Projects in {loc}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* COL 4: Get In Touch */}
          <div>
            <h3 className="font-extrabold text-white mb-4 text-base tracking-wider uppercase text-amber-400">Get In Touch</h3>
            <ul className="space-y-3.5 text-sm">
              <li className="flex items-start gap-3 text-slate-300">
                <MapPin size={18} className="text-amber-400 mt-0.5 shrink-0" />
                <span className="font-medium">Kondapur, Hyderabad, Telangana 500084, India</span>
              </li>
              <li className="flex items-center gap-3 text-slate-300">
                <Phone size={18} className="text-amber-400 shrink-0" />
                <a href="tel:+919493943946" className="font-bold text-white hover:text-amber-400 transition-colors">+91 94939 43946</a>
              </li>
              <li className="flex items-center gap-3 text-slate-300">
                <MessageCircle size={18} className="text-emerald-400 shrink-0" />
                <a
                  href="https://wa.me/919493943946?text=Hi%2C%20I'm%20looking%20for%20a%20property%20in%20Hyderabad"
                  target="_blank" rel="noopener noreferrer"
                  className="font-bold text-emerald-400 hover:underline transition-colors"
                >
                  WhatsApp Us
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* BOTTOM COPYRIGHT BAR */}
        <div className="pt-8 border-t border-amber-500/20">
          <div className="flex flex-col md:flex-row justify-between items-center gap-3 text-xs md:text-sm text-slate-400 font-medium">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <p>© {new Date().getFullYear()} Naani Projects. All rights reserved.</p>
              <span className="hidden sm:inline text-slate-600">•</span>
              <Link to="/privacy-policy" className="text-slate-400 hover:text-amber-400 transition-colors">
                Privacy Policy
              </Link>
            </div>
            <p className="text-amber-400/90 font-bold">Find the Right Property, Smarter &amp; Faster on WhatsApp</p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
