import React from 'react';

type MascotSlotProps = {
  context:
    | 'onboarding-welcome'
    | 'first-swipe'
    | 'loading-destination'
    | 'empty-saved'
    | 'empty-trips'
    | 'premium-upsell'
    | 'route-generation'
    | 'location-permission'
    | 'error-state'
    | 'achievement'
    | 'account-success'
    | string;
};

export function MascotSlot({ context }: MascotSlotProps) {
  void context;
  // Future Tavi illustration slot.
  // Future Tavi helper message slot.
  // Future Tavi animation slot.
  return null;
}
