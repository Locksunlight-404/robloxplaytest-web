import type { Metadata } from "next";
import { Faq } from "@/components/Faq";
import { Features } from "@/components/Features";
import { Footer } from "@/components/Footer";
import { GetTheApp } from "@/components/GetTheApp";
import { Header } from "@/components/Header";
import { Hero } from "@/components/Hero";
import { ProductPreview } from "@/components/ProductPreview";
import { Setup } from "@/components/Setup";
import { STREAM_DESCRIPTION, STREAM_NAME } from "@/lib/site";
import "./stream.css";

export const metadata: Metadata = {
  title: STREAM_NAME,
  description: STREAM_DESCRIPTION,
  openGraph: {
    title: `${STREAM_NAME}: your chat picks the games`,
    description: STREAM_DESCRIPTION,
    images: [{ url: "/media/og-stream.png", width: 1200, height: 630 }],
  },
  twitter: { images: ["/media/og-stream.png"] },
};

export default function StreamPage() {
  return (
    <div className="stream">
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
    </div>
  );
}
