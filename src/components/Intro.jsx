import { useEffect, useState } from 'react';

const KHUB_LOGO_REMOTE =
  'https://raw.githubusercontent.com/heinhtetzaw1212/assets/main/IMG_8724.PNG';
const KHUB_LOGO_LOCAL = '/assets/Group%20111-DBo5oW6Z.png'; // fallback (same as navbar)
const TAKUMI_LOGO = '/assets/Takumivertex-CGsXQl9c.jpg'; // same as footer

export default function Intro({ onComplete }) {
  const [phase, setPhase] = useState('enter');
  const [logoSrc, setLogoSrc] = useState(KHUB_LOGO_REMOTE);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('hold'), 300);
    const t2 = setTimeout(() => setPhase('exit'), 2600);
    const t3 = setTimeout(() => onComplete(), 3400);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 font-sans text-center transition-opacity duration-700 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ background: '#050505' }}
    >
      <style>{`
        @keyframes khubSubtleFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-8px); }
        }
        @keyframes khubGoldFlow {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        @keyframes khubProgress {
          0% { transform: translateX(-100%); opacity: 0; }
          50% { opacity: 1; }
          100% { transform: translateX(100%); opacity: 0; }
        }
        .khub-intro-float { animation: khubSubtleFloat 8s ease-in-out infinite; }
        .khub-intro-gold {
          background-image: linear-gradient(90deg, #8e5a1d, #f9e498, #d4af37, #f9e498, #8e5a1d);
          background-size: 200% auto;
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
          color: transparent;
          animation: khubGoldFlow 8s linear infinite;
        }
        .khub-intro-progress { animation: khubProgress 4s infinite ease-in-out; }
      `}</style>

      {/* soft gold glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#d4af37]/[0.02] blur-[100px] rounded-full pointer-events-none" />

      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-4xl">
        {/* K-Hub logo card */}
        <div className={`khub-intro-float relative mb-10 transition-all duration-700 ${phase === 'enter' ? 'opacity-0 scale-90' : 'opacity-100 scale-100'}`}>
          <div className="relative w-48 h-48 md:w-64 md:h-64 flex items-center justify-center rounded-[2.5rem] bg-black shadow-2xl overflow-hidden ring-1 ring-white/5">
            <img
              src={logoSrc}
              onError={() => setLogoSrc(KHUB_LOGO_LOCAL)}
              alt="K-Hub Logo"
              className="relative z-10 w-full h-full object-cover brightness-[1.05]"
            />
          </div>
          <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-32 h-4 bg-black/60 blur-xl rounded-full" />
        </div>

        {/* Powered by Takumi Vertex */}
        <div className={`w-full transition-all duration-700 delay-200 ${phase === 'enter' ? 'opacity-0 translate-y-4' : 'opacity-100 translate-y-0'}`}>
          <p className="mb-3 text-[9px] md:text-[10px] font-semibold uppercase tracking-[0.6em] text-white/70">
            Powered by
          </p>

          <img
            src={TAKUMI_LOGO}
            alt="Takumi Vertex Technology"
            className="mx-auto mb-4 h-12 md:h-14 w-auto object-contain rounded-lg"
          />

          <h2 className="mb-10 pr-4 whitespace-nowrap khub-intro-gold text-xl sm:text-2xl md:text-3xl font-black uppercase tracking-tight italic">
            Takumi Vertex Technology
          </h2>

          <div className="relative h-[1px] w-32 md:w-40 mx-auto overflow-hidden bg-white/10 rounded-full">
            <div className="khub-intro-progress absolute top-0 h-full w-full bg-gradient-to-r from-transparent via-[#d4af37]/60 to-transparent" />
          </div>
        </div>
      </div>
    </div>
  );
}
