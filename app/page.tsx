'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'motion/react';
import { CITIES, CityId, VehicleType } from '@/lib/fast-data';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';
import SolutionsSection from '@/components/SolutionsSection';
import HowItWorksSection from '@/components/HowItWorksSection';
import WhyFastSection from '@/components/WhyFastSection';
import ChampionsBanner from '@/components/ChampionsBanner';
import PartnersSection from '@/components/PartnersSection';
import DownloadSection from '@/components/DownloadSection';
import Footer from '@/components/Footer';
import BookingModal from '@/components/BookingModal';
import ChampionModal from '@/components/ChampionModal';
import InfoModal, { InfoTopic } from '@/components/InfoModal';

export default function HomePage() {
  const [selectedCityId, setSelectedCityId] = useState<CityId>('cotonou');
  const [bookingVehicle, setBookingVehicle] = useState<VehicleType | null>(null);
  const [championsOpen, setChampionsOpen] = useState(false);
  const [infoState, setInfoState] = useState<{
    topic: InfoTopic;
    downloadSource?: 'play' | 'apk';
  } | null>(null);

  const anyModalOpen = Boolean(bookingVehicle || championsOpen || infoState);

  useEffect(() => {
    if (!anyModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [anyModalOpen]);

  const city = CITIES[selectedCityId];

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col">
        <Header
          selectedCity={selectedCityId}
          onSelectCity={setSelectedCityId}
          onOpenDownload={() => setInfoState({ topic: 'download', downloadSource: 'apk' })}
        />

        <main id="accueil" className="flex-1">
          <HeroSection
            city={city}
            onOpenBooking={(vehicle = 'taxi') => setBookingVehicle(vehicle)}
            onOpenChampions={() => setChampionsOpen(true)}
          />

          <SolutionsSection
            city={city}
            onOpenBooking={(vehicle) => setBookingVehicle(vehicle)}
          />

          <HowItWorksSection onOpenGuide={() => setInfoState({ topic: 'guide' })} />

          <WhyFastSection />

          <ChampionsBanner onOpenChampions={() => setChampionsOpen(true)} />

          <PartnersSection />

          <DownloadSection
            onOpenDownload={(source = 'apk') =>
              setInfoState({ topic: 'download', downloadSource: source })
            }
          />
        </main>

        <Footer
          onOpenDownload={(source = 'apk') =>
            setInfoState({ topic: 'download', downloadSource: source })
          }
          onOpenChampions={() => setChampionsOpen(true)}
          onOpenInfo={(topic) => setInfoState({ topic })}
        />

        <AnimatePresence>
          {bookingVehicle && (
            <BookingModal
              key="booking-modal"
              city={city}
              initialVehicle={bookingVehicle}
              onSelectCity={setSelectedCityId}
              onClose={() => setBookingVehicle(null)}
            />
          )}

          {championsOpen && (
            <ChampionModal
              key="champion-modal"
              city={city}
              onSelectCity={setSelectedCityId}
              onClose={() => setChampionsOpen(false)}
            />
          )}

          {infoState && (
            <InfoModal
              key={`info-${infoState.topic}`}
              topic={infoState.topic}
              downloadSource={infoState.downloadSource}
              city={city}
              onClose={() => setInfoState(null)}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}
