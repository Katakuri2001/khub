import Faq from '../components/Faq';

export default function Help() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0f172a] via-[#071033] to-[#061426] py-16">
      <div className="max-w-5xl mx-auto px-6 lg:px-12">
        <div className="bg-[#f6f8fc] backdrop-blur-md border border-[#2F327D]/10 rounded-2xl p-10 shadow-lg">
          <h1 className="text-4xl font-extrabold text-[#2F327D] mb-3">Help Center</h1>
          <p className="text-[#696984] mb-6">Browse FAQs and helpful resources.</p>
          <Faq />
        </div>
      </div>
    </div>
  );
}