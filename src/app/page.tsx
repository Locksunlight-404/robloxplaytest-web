import { Faq } from "@/components/Faq";
import { Features } from "@/components/Features";
import { Footer } from "@/components/Footer";
import { GetTheApp } from "@/components/GetTheApp";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { ProductPreview } from "@/components/ProductPreview";
import { Setup } from "@/components/Setup";

export default function Home() {
  return (
    <>
      <Header />
      <main id="top">
        <Hero />
        <Setup />
        <Features />
        <ProductPreview />
        <GetTheApp />
        <Faq />
      </main>
      <Footer />
    </>
  );
}
