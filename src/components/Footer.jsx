import { useEffect, useRef } from 'react';
import { IconTelegram, IconFacebook, IconYoutube } from './Icons';

const LOGO = '/assets/Group%20111-DBo5oW6Z.png';
const TAKUMI_LOGO = '/assets/Takumivertex-CGsXQl9c.jpg';

function PoweredBy() {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) entry.target.classList.add('footer-powered-visible');
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="footer-powered-banner w-full flex flex-col items-center justify-center mt-10 mb-2">
      <style>{`
        .footer-powered-banner {
          opacity: 0;
          transform: translateY(24px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1),
                      transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .footer-powered-banner.footer-powered-visible {
          opacity: 1;
          transform: translateY(0);
        }
        .footer-powered-banner.footer-powered-visible .footer-powered-text {
          animation: footerFadeIn 0.6s 0.2s both;
        }
        .footer-powered-banner.footer-powered-visible .footer-powered-logo-wrap {
          animation: footerFadeIn 0.6s 0.5s both;
        }
        .footer-powered-banner.footer-powered-visible .footer-powered-glow {
          animation: footerGlowPulse 3s 1s ease-in-out infinite;
        }
        .footer-shimmer {
          background: linear-gradient(
            105deg,
            transparent 40%,
            rgba(212, 175, 55, 0.15) 45%,
            rgba(212, 175, 55, 0.25) 50%,
            rgba(212, 175, 55, 0.15) 55%,
            transparent 60%
          );
          background-size: 250% 100%;
          animation: footerShimmer 4s 1s ease-in-out infinite;
        }
        @keyframes footerFadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes footerShimmer {
          0%   { background-position: 200% center; }
          100% { background-position: -200% center; }
        }
        @keyframes footerGlowPulse {
          0%, 100% { opacity: 0.3; transform: scaleX(1); }
          50%      { opacity: 0.7; transform: scaleX(1.3); }
        }
      `}</style>
      <div className="w-24 h-[1px] bg-gradient-to-r from-transparent via-[#d4af37]/40 to-transparent mb-6" />
      <p className="footer-powered-text text-[10px] font-semibold uppercase tracking-[0.5em] text-white/50 mb-4">
        Powered by
      </p>
      <a
        href="https://takumivertex-technology.com"
        target="_blank"
        rel="noopener noreferrer"
        className="footer-powered-logo-wrap relative overflow-hidden rounded-xl cursor-pointer hover:scale-105 transition-transform duration-300"
      >
        <img src={TAKUMI_LOGO} alt="Takumi Vertex Technology" className="h-12 md:h-14 w-auto object-contain relative z-10" />
        <div className="footer-shimmer absolute inset-0 z-20 pointer-events-none" />
      </a>
      <div className="footer-powered-glow w-20 h-3 mt-3 bg-[#d4af37]/10 blur-xl rounded-full" />
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="w-full bg-gradient-to-t from-[#1a1b2e] to-[#252641] py-12">
      <div className="w-full flex flex-col md:flex-row justify-center items-center gap-x-[30px] gap-y-6 md:gap-y-0 px-4">
        <div className="w-16 h-16 sm:w-[80px] sm:h-[80px] rounded-full p-2 bg-white/5 border border-white/10">
          <img src={LOGO} alt="K-Hub logo" className="w-full h-full object-contain" />
        </div>
        <div className="h-16 lg:h-[80px] hidden md:block w-[1px] bg-gradient-to-b from-transparent via-gray-400/60 to-transparent" />
        <div className="flex flex-col items-center md:items-start text-center md:text-left">
          <h1 className="font-Poppins text-white font-semibold">Virtual Class for Zoom</h1>
          <div className="mt-3 flex flex-col md:flex-row gap-x-6 gap-y-2 text-[#B2B3CF]">
            <span className="hover:text-white transition-colors cursor-pointer">Careers</span>
            <span className="hover:text-white transition-colors cursor-pointer">Privacy Policy</span>
            <span className="hover:text-white transition-colors cursor-pointer">Terms &amp; Conditions</span>
          </div>
        </div>
      </div>
      <div className="w-full flex justify-center items-center mt-8 px-4">
        <div className="m-auto w-full max-w-3xl items-start flex flex-col gap-y-[10px] text-white">
          <div className="flex gap-x-[12px] sm:gap-x-[20px] items-start hover-lift cursor-pointer">
            <IconTelegram className="text-white text-base" />
            <a href="https://t.me/Khubcentre" target="_blank" className="text-white break-all hover:text-[#00e6d0] transition-colors">
              https://t.me/Khubcentre
            </a>
          </div>
          <div className="flex gap-x-[12px] sm:gap-x-[20px] items-start hover-lift cursor-pointer">
            <IconFacebook className="text-white text-base" />
            <a href="https://www.facebook.com/YNB22" target="_blank" className="text-white break-all hover:text-[#6b6bff] transition-colors">
              https://www.facebook.com/YNB22
            </a>
          </div>
          <div className="flex gap-x-[12px] sm:gap-x-[20px] items-start hover-lift cursor-pointer">
            <IconYoutube className="text-white text-base" />
            <a href="https://www.youtube.com/@yannaingbo22" target="_blank" className="text-white break-all hover:text-[#ff0000] transition-colors">
              https://www.youtube.com/@yannaingbo22
            </a>
          </div>
        </div>
      </div>
      <PoweredBy />
      <div className="w-full flex justify-center items-center mt-4 text-[#B2B3CF] px-4">
        <h1 className="font-Poppins text-sm sm:text-base text-center text-[#B2B3CF]">@2026 K-Hub All Rights Reserved</h1>
      </div>
    </footer>
  );
}