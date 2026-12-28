import { DashboardShowcase } from "@/components/DashboardShowcase";
import { Faq } from "@/components/Faq";
import { Features } from "@/components/Features";
import { Footer } from "@/components/Footer";
import { GetTheApp } from "@/components/GetTheApp";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { HowItWorks } from "@/components/HowItWorks";
import { NoLoginBanner } from "@/components/NoLoginBanner";
import { OverlayShowcase } from "@/components/OverlayShowcase";
import { PainPoints } from "@/components/PainPoints";
import { Setup } from "@/components/Setup";
import { SyncShowcase } from "@/components/SyncShowcase";

export default function Home() {
  return (
    <>
      <div className="ambient ambient-a" aria-hidden="true" />
      <div className="ambient ambient-b" aria-hidden="true" />
      <Header />
      <main id="top">
        <Hero />
        <NoLoginBanner />
        <PainPoints />
        <HowItWorks />
        <Features />
        <DashboardShowcase />
        <OverlayShowcase />
        <SyncShowcase />
        <GetTheApp />
        <Setup />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
