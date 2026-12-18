import Faq from '../components/Faq';
import BackButton from '../components/common/BackButton';

export default function Help({ embedded = false }) {
  const content = (
        <div className="bg-white/[0.05] backdrop-blur-md border border-white/10 rounded-2xl p-6 sm:p-10 shadow-lg">
          <h1 className={`${embedded ? 'text-2xl' : 'text-4xl'} font-extrabold text-white mb-3`}>Help Center</h1>
          <p className="text-slate-300 mb-6">Browse FAQs and helpful resources.</p>
          <Faq />
        </div>
  );

  if (embedded) return content;

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f172a] via-[#071033] to-[#061426] py-16">
      <div className="max-w-5xl mx-auto px-6 lg:px-12">
        <div className="mb-4">
          <BackButton />
        </div>
        {content}
      </div>
    </div>
  );
}