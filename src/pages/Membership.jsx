import { useEffect, useState } from 'react';
import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import { IconCheck } from '../components/Icons';
import { getSetting } from '../api/settingsApi';

export default function Membership() {
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    getSetting('membership_plans')
      .then((data) => {
        if (alive) {
          setPlans(Array.isArray(data) ? data : []);
          setLoading(false);
        }
      })
      .catch((err) => {
        console.error('Failed to query memberships', err);
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="bg-animated px-4 sm:px-6 lg:px-8 py-6 sm:py-8 min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 w-full max-w-[1200px] mx-auto py-8 sm:py-12">
        <div className="w-full h-auto">
          <h1 className="text-[#2F327D] font-Lexend text-center font-semibold text-3xl sm:text-4xl mb-6 sm:mb-8">
            Affordable pricing
          </h1>
          {loading ? (
            <div className="text-center text-[#00CBB8] font-Lexend py-20 text-xl animate-pulse">
              Loading exclusive plans...
            </div>
          ) : plans.length === 0 ? (
            <div className="text-center text-[#696984]/90 font-Lexend py-20 text-lg">
              No membership plans are currently available. Please check back later.
            </div>
          ) : (
            <div className="flex flex-wrap gap-6 sm:gap-8 lg:gap-12 justify-center items-stretch mt-8 sm:mt-12">
              {plans.map((plan, idx) => {
                const highlighted = String(plan.highlight) === 'true';
                return (
                  <div
                    key={plan.id || idx}
                    className={`flex flex-col w-full max-w-[400px] ${highlighted ? 'md:scale-105 z-10' : ''} transition-transform`}
                  >
                    <div
                      className={`flex flex-col flex-1 h-full bg-[#f6f8fc] backdrop-blur-md rounded-2xl px-5 sm:px-7 py-8 sm:py-10 shadow-2xl relative ${
                        highlighted
                          ? 'border-2 border-cyan-400/50 shadow-[0_0_30px_rgba(6,182,212,0.15)]'
                          : 'border border-[#2F327D]/10'
                      }`}
                    >
                      {highlighted && (
                        <div className="absolute -top-4 inset-x-0 w-max mx-auto px-4 py-1 bg-gradient-to-r from-cyan-400 to-blue-500 rounded-full text-xs font-bold text-black uppercase tracking-widest shadow-lg">
                          Most Popular
                        </div>
                      )}
                      <p className="font-bold text-[#49BBBD] text-lg">{plan.name}</p>
                      <h1 className="mt-4 text-3xl sm:text-4xl lg:text-[45px] font-bold font-Lexend leading-none">
                        {plan.price}
                        <span className="uppercase text-[16px] font-semibold text-[#696984]/90 ml-2">/ {plan.duration}</span>
                      </h1>
                      <div className="mt-8 sm:mt-10 flex-1 flex flex-col gap-y-4 sm:gap-y-6">
                        {Array.isArray(plan.features) &&
                          plan.features.map((feature, i) =>
                            feature && feature.trim() ? (
                              <div key={i} className="flex items-start gap-x-[15px]">
                                <div className="p-[8px] bg-emerald-500/20 text-emerald-400 rounded-full mt-1 flex-shrink-0">
                                  <IconCheck className="text-[12px]" />
                                </div>
                                <h1 className="font-Lexend text-[#2F327D]/60 leading-snug text-[15px]">{feature}</h1>
                              </div>
                            ) : null,
                          )}
                      </div>
                      <div
                        className={`mt-8 sm:mt-12 w-full py-4 rounded-[15px] flex justify-center items-center cursor-pointer transition-all ${
                          highlighted
                            ? 'bg-gradient-to-r from-[#23BDEE] to-[#49BBBD] md:hover:scale-105 shadow-[0_10px_20px_rgba(73,187,189,0.3)]'
                            : 'bg-[#eef1f7] hover:bg-white/20'
                        }`}
                      >
                        <h1 className="font-semibold font-Lexend text-[#2F327D]">
                          {highlighted ? 'Subscribe Now' : 'Choose Plan'}
                        </h1>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}