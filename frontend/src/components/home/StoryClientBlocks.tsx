"use client";

import { CarteraHomePreview } from "@/components/home/CarteraHomePreview";
import { HomeClientErrorBoundary } from "@/components/home/HomeClientErrorBoundary";
import { MegaGraficoHomePreviews } from "@/components/home/MegaGraficoHomePreviews";
import { NoticiasHomePreview } from "@/components/home/NoticiasHomePreview";
import { EventsGalleryCarousel } from "@/components/home/EventsGalleryCarousel";
import { SocialMediaBar } from "@/components/home/SocialMediaBar";

export function SafeMegaGraficoHomePreviews() {
  return (
    <HomeClientErrorBoundary>
      <MegaGraficoHomePreviews />
    </HomeClientErrorBoundary>
  );
}

export function SafeCarteraHomePreview() {
  return (
    <HomeClientErrorBoundary>
      <CarteraHomePreview />
    </HomeClientErrorBoundary>
  );
}

export function SafeNoticiasHomePreview() {
  return (
    <HomeClientErrorBoundary>
      <NoticiasHomePreview />
    </HomeClientErrorBoundary>
  );
}

export function SafeSocialMediaBar() {
  return <SocialMediaBar />;
}

export function SafeEventsGalleryCarousel() {
  return (
    <HomeClientErrorBoundary>
      <EventsGalleryCarousel />
    </HomeClientErrorBoundary>
  );
}
