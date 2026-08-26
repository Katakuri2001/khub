import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { IconHelp, IconPlus, IconMinus } from './Icons';

const DEFAULT_FAQS = [
  {
    id: 1,
    question: 'How do I enroll in a course?',
    answer:
      "Simply browse our course catalog, select the course you're interested in, and click the 'Enroll Now' button. You'll be guided through the payment process and gain immediate access to the course materials.",
  },
  {
    id: 2,
    question: 'Can I access courses offline?',
    answer:
      'Currently, our courses require an internet connection to stream video content. However, you can download course materials and notes for offline viewing. We\u2019re working on an offline mobile app feature.',
  },
  {
    id: 3,
    question: 'What payment methods do you accept?',
    answer:
      'We accept all major credit cards, debit cards, PayPal, and various digital payment methods. All transactions are secured with industry-standard encryption.',
  },
  {
    id: 4,
    question: 'Do you offer certificates?',
    answer:
      "Yes! Upon successful completion of a course, you'll receive a verified certificate that you can add to your LinkedIn profile, resume, or share with employers.",
  },
  {
    id: 5,
    question: 'Can I get a refund?',
    answer:
      "We offer a 30-day money-back guarantee for most courses. If you're not satisfied with your purchase, contact our support team within 30 days for a full refund.",
  },
  {
    id: 6,
    question: 'How long do I have access to courses?',
    answer:
      'Once you purchase a course, you get lifetime access! You can learn at your own pace and revisit the material anytime, anywhere.',
  },
];

export function ContactSupportButton({ className = '' }) {
  return (
    <Link
      to="/support"
      className={`btn-neon px-6 py-3 text-white font-semibold rounded-full hover:shadow-lg transform hover:scale-105 transition ${className}`}
    >
      Contact Support
    </Link>
  );
}

export function ViewHelpButton({ className = '' }) {
  return (
    <Link
      to="/help"
      className={`px-6 py-3 bg-transparent border border-[#49BBBD] text-[#49BBBD] rounded-full hover:bg-[#49BBBD] hover:text-white transition font-Poppins ${className}`}
    >
      View Help Center
    </Link>
  );
}

export default function Faq() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [openIdx, setOpenIdx] = useState(null);

  useEffect(() => {
    setItems(DEFAULT_FAQS);
    setLoading(false);
  }, []);

  const toggle = (idx) => setOpenIdx((d) => (d === idx ? null : idx));

  if (loading) {
    return (
      <section className="container mx-auto px-6 lg:px-12 mt-12">
        <div className="text-center py-8">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#00CBB8] mx-auto" />
          <p className="mt-4 text-[#696984]">Loading FAQs...</p>
        </div>
      </section>
    );
  }

  return (
    <section className="container mx-auto px-6 lg:px-12 mt-12">
      <div className="glass-morphism rounded-3xl p-8 shadow-2xl">
        <div className="text-center mb-12">
          <h2 className="text-3xl lg:text-4xl font-bold gradient-text mb-4">
            Frequently Asked Questions
          </h2>
          <p className="text-[#696984] text-lg font-Poppins">
            Find answers to common questions about our courses and platform
          </p>
        </div>
        <div className="max-w-4xl mx-auto">
          <div className="space-y-4">
            {items.map((faq, idx) => (
              <div
                key={faq.id}
                className="glass-morphism rounded-xl overflow-hidden transition-all duration-300 hover-lift"
              >
                <button
                  onClick={() => toggle(idx)}
                  className="w-full px-6 py-4 text-left flex items-center justify-between hover:bg-[#f6f8fc] transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <IconHelp className="text-[#00CBB8] text-base" />
                    <h3 className="text-lg font-semibold text-[#2F327D] font-Poppins">{faq.question}</h3>
                  </div>
                  <div className="text-[#696984]">
                    {openIdx === idx ? <IconMinus className="text-base" /> : <IconPlus className="text-base" />}
                  </div>
                </button>
                <div className={`overflow-hidden transition-all duration-300 ${openIdx === idx ? 'max-h-96' : 'max-h-0'}`}>
                  <div className="px-6 pb-4">
                    <p className="text-[#696984] leading-relaxed pl-8 font-Poppins">{faq.answer}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-12">
            <p className="text-[#696984] mb-4 font-Poppins">Still have questions? We&apos;re here to help!</p>
            <div className="flex justify-center gap-4">
              <ContactSupportButton />
              <ViewHelpButton />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}