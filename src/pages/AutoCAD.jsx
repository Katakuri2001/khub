import Navbar from '../components/Navbar';
import Footer from '../components/Footer';
import CourseCarousel from '../components/CourseCarousel';
import { IconPen, IconClock, IconChevronLeft, IconChevronRight } from '../components/Icons';

const LOGO = '/assets/AutoCAD%20Logo-Beu_w22g.png';
const THUMB = '/assets/Rectangle%2033-B4wsBTWo.png';
const AVATAR = '/assets/Group%20122-BIHUP62S.png';

const CARDS = Array.from({ length: 6 });

export default function AutoCAD() {
  return (
    <div className="bg-animated p-4 sm:p-6 lg:p-8 min-h-screen flex flex-col">
      <Navbar />
      <div className="w-full px-4 sm:px-6 mt-6">
        <CourseCarousel category="AutoCAD" />
      </div>
      <section className="w-full bg-[#9DCCFF]/40 px-[20px] lg:px-[30px] py-[30px]">
        <div className="w-full flex justify-center items-center h-auto mb-[90px]">
            <div className="flex w-full md:w-[900px] bg-white/[0.06] py-[20px] rounded-[20px] px-6 sm:px-[60px] gap-y-[20px] sm:gap-y-0 flex-col sm:flex-row justify-center items-center sm:gap-x-[40px] lg:gap-x-[90px]">
            <div className="flex justify-center w-[100px] h-[100px] overflow-hidden">
              <img src={LOGO} alt="" className="w-full h-full object-cover" />
            </div>
            <div>
              <h1 className="text-[#D23152] text-[25px] font-Lexend font-bold mb-[10px] text-center sm:text-start">
                AutoCAD
              </h1>
              <p className="font-Lexend text-[#D23152] font-bold text-[15px] text-center sm:text-start">
                Professional Computer-Aided Design Software used to create precise 2D drawings and 3D models.
              </p>
            </div>
          </div>
        </div>
        <div className="w-full flex justify-center items-center h-auto">
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-[50px] justify-items-center">
            {CARDS.map((_, idx) => {
              const dark = idx === 5;
              return (
                <div
                  key={idx}
                  className={`w-full max-w-[330px] h-auto rounded-2xl overflow-hidden py-[35px] px-[20px] ${
                    dark ? 'bg-[#252641] relative' : 'bg-white/[0.06]'
                  }`}
                >
                  <div className="w-full h-[200px] rounded-2xl overflow-hidden">
                    <img src={THUMB} alt="" className="w-full h-full object-cover" />
                  </div>
                  <div className="mt-[20px] flex justify-between items-center">
                    <div className="flex items-center gap-x-[10px]">
                      <IconPen className={dark ? 'text-white' : 'text-gray-500'} />
                      <h1 className="font-Poppins text-gray-500">Design</h1>
                    </div>
                    <div className="flex items-center gap-x-[10px]">
                      <IconClock className={dark ? 'text-white' : 'text-gray-500'} />
                      <h1 className="text-gray-500">3 Month</h1>
                    </div>
                  </div>
                  <h1 className="font-Poppins text-[#252641] font-semibold text-[20px] mt-[15px]">
                    AUTO CAD 2D Course
                  </h1>
                  <p className="mt-[20px] font-Poppins text-slate-400">
                    Master the essentials of AutoCAD 2D with step-by step guidance. Learn to create professional
                    drawings with precision and ease.
                  </p>
                  <div className="w-full mt-[30px] flex justify-between items-center">
                    <div className="flex gap-x-[10px] items-center">
                      <div className="w-[35px] h-[35px] rounded-[50%] overflow-hidden bg-gray-500 cursor-pointer">
                        <img src={AVATAR} alt="" className="w-full h-full object-cover" />
                      </div>
                      <h1 className="font-Poppins text-black font-semibold text-[15px]">Kelly</h1>
                    </div>
                    <div>
                      <h1 className="text-[20px] font-Poppins font-bold text-[#49BBBD] cursor-pointer">$ 80</h1>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="w-full flex justify-center md:justify-end items-center mt-[80px] mb-[50px]">
          <div className="flex items-center gap-x-[20px]">
            <div className="flex justify-center items-center w-[50px] h-[50px] group hover:bg-[#00CBB8] transition-all duration-150 bg-[#49BBBD]/20 border border-[#49BBBD]/40 rounded-[5px] cursor-pointer">
              <IconChevronLeft className="text-white text-[30px]" />
            </div>
            <div className="flex justify-center items-center w-[50px] h-[50px] group hover:bg-[#00CBB8] transition-all duration-150 bg-[#49BBBD]/20 border border-[#49BBBD]/40 rounded-[5px] cursor-pointer">
              <IconChevronRight className="text-white text-[30px]" />
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}