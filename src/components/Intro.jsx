import { useEffect, useState } from 'react';

const LOGO = '/assets/Group%20111-DBo5oW6Z.png';

export default function Intro({ onComplete }) {
  const [phase, setPhase] = useState('enter');

  useEffect(() => {
    const t1 = setTimeout(() => setPhase('hold'), 300);
    const t2 = setTimeout(() => setPhase('exit'), 2200);
    const t3 = setTimeout(() => onComplete(), 3000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onComplete]);

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-700 ${
        phase === 'exit' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      style={{ background: 'linear-gradient(135deg, #252641 0%, #2f327d 55%, #1e1f38 100%)' }}
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-[#00CBB8]/10 blur-[120px] animate-pulse" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] rounded-full bg-[#5B72EE]/10 blur-[100px] animate-pulse" style={{ animationDelay: '0.5s' }} />
      </div>

      <div className="relative flex flex-col items-center gap-6">
        <div
          className={`relative transition-all duration-700 ease-out ${
            phase === 'enter' ? 'scale-75 opacity-0' : 'scale-100 opacity-100'
          }`}
        >
          <div className="absolute -inset-8 rounded-full bg-gradient-to-r from-[#00CBB8]/20 via-[#5B72EE]/15 to-[#00CBB8]/20 blur-xl animate-pulse" />
          <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full overflow-hidden border-2 border-white/20 shadow-[0_0_50px_rgba(0,203,184,0.35)] bg-white/[0.06] p-2">
            <img src={LOGO} alt="K-Hub" className="w-full h-full object-cover rounded-full" />
          </div>
        </div>

        <div
          className={`text-center transition-all duration-700 delay-200 ease-out ${
            phase === 'enter' ? 'translate-y-4 opacity-0' : 'translate-y-0 opacity-100'
          }`}
        >
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight font-Lexend text-white">
            K-Hub
          </h1>
          <p className="mt-2 text-sm sm:text-base text-[#B2B3CF] tracking-widest uppercase font-Poppins">
            Virtual Learning Campus
          </p>
        </div>

        <div
          className={`mt-4 transition-all duration-500 delay-500 ${
            phase === 'enter' ? 'opacity-0' : 'opacity-100'
          }`}
        >
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-gradient-to-r from-[#00CBB8] to-[#5B72EE] animate-bounce"
                style={{ animationDelay: `${i * 0.15}s`, animationDuration: '0.8s' }}
              />
            ))}
          </div>
        </div>
      </div>

      <div
        className={`absolute bottom-12 text-xs text-[#B2B3CF]/60 tracking-wider transition-opacity duration-500 delay-700 ${
          phase === 'enter' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        Powered by Takumi Vertex Technology
      </div>
    </div>
  );
}
