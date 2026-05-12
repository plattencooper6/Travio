import React from 'react';
import { Attraction } from '../types/attraction';
import { HoverRevealCard } from './HoverRevealCard';

type AttractionCardProps = {
  attraction: Attraction;
  onAddToItinerary?: (attraction: Attraction) => void;
  onReveal?: (attraction: Attraction) => void;
};

export function AttractionCard({ attraction, onAddToItinerary, onReveal }: AttractionCardProps) {
  return (
    <HoverRevealCard attraction={attraction} onAddToItinerary={onAddToItinerary} onReveal={onReveal} />
  );
}
