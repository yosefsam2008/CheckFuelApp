import React, { useEffect } from 'react';

interface InterstitialAdProps {
  show: boolean;
  onDone: () => void;
}

// web has no interstitials: done at once
const InterstitialAd: React.FC<InterstitialAdProps> = ({ onDone }) => {
  useEffect(() => {
    onDone();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
};

export default InterstitialAd;
